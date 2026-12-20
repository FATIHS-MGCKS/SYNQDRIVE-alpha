#!/usr/bin/env bash
# Billing pricebook CUTOVER-503 external nginx barrier — install / verify / remove.
# Matches the live Hostinger layout (nginx.conf includes conf.d/*.conf and sites-enabled/* at http level;
# the app lives in ONE regular file sites-enabled/synqdrive with 443 TLS server{} + 80 redirect server{}).
#
# Model:
#   http context   -> <nginx>/conf.d/00-synqdrive-billing-cutover-barrier-map.conf   (map only)
#   server context -> <nginx>/synqdrive-billing-cutover/server-barrier.conf          (if/error_page/location @named)
#   site file      -> one managed include block inserted into every server{} that contains proxy_pass
# Removal restores the site file byte-for-byte (sha256 compared with the pre-enable capture).
#
# Test harness overrides (SYNQDRIVE_BARRIER_TEST_HARNESS=1 only):
#   NGINX_CONF_ROOT, SYNQDRIVE_NGINX_SITE, BARRIER_NGINX_TEST_CMD, BARRIER_NGINX_RELOAD_CMD

BARRIER_MARK_BEGIN="# BEGIN SYNQDRIVE_BILLING_CUTOVER_BARRIER (managed; remove only via billing-pricebook-cutover-external-barrier-disable.sh)"
BARRIER_MARK_END="# END SYNQDRIVE_BILLING_CUTOVER_BARRIER"
BARRIER_EXIT_SITE_DRIFT=5

barrier_harness() { [[ "${SYNQDRIVE_BARRIER_TEST_HARNESS:-0}" == "1" ]]; }

barrier_conf_root() {
  if barrier_harness && [[ -n "${NGINX_CONF_ROOT:-}" ]]; then echo "$NGINX_CONF_ROOT"; else echo /etc/nginx; fi
}
barrier_site_path() {
  if barrier_harness && [[ -n "${SYNQDRIVE_NGINX_SITE:-}" ]]; then echo "$SYNQDRIVE_NGINX_SITE"; else echo "${SYNQDRIVE_NGINX_SITE:-/etc/nginx/sites-enabled/synqdrive}"; fi
}
barrier_map_path() { echo "$(barrier_conf_root)/conf.d/00-synqdrive-billing-cutover-barrier-map.conf"; }
barrier_server_dir() { echo "$(barrier_conf_root)/synqdrive-billing-cutover"; }
barrier_server_path() { echo "$(barrier_server_dir)/server-barrier.conf"; }
barrier_state_dir() { echo "${SYNQDRIVE_SHARED_ROOT:-/opt/synqdrive/shared}/state/billing-pricebook-cutover"; }
barrier_marker() { echo "$(barrier_state_dir)/external-503-barrier.enabled"; }
barrier_state_file() { echo "$(barrier_state_dir)/external-503-barrier.state.env"; }

barrier_nginx_test() {
  if barrier_harness && [[ -n "${BARRIER_NGINX_TEST_CMD:-}" ]]; then bash -c "$BARRIER_NGINX_TEST_CMD"; else nginx -t; fi
}
barrier_nginx_reload() {
  if barrier_harness && [[ -n "${BARRIER_NGINX_RELOAD_CMD:-}" ]]; then bash -c "$BARRIER_NGINX_RELOAD_CMD"; else systemctl reload nginx; fi
}

barrier_sha256() { sha256sum "$1" | awk '{print $1}'; }

barrier_require_root() {
  if barrier_harness; then return 0; fi
  if [[ "$(id -u)" != "0" ]]; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=root_required (run via: sudo -n -H <bootstrap entry> barrier-enable)" >&2
    return 1
  fi
}

# Insert the managed include into every server{} block that contains proxy_pass. Prints new file content.
barrier_render_site_with_include() {
  local site=$1 include_path=$2
  awk -v begin="$BARRIER_MARK_BEGIN" -v end="$BARRIER_MARK_END" -v inc="    include ${include_path};" '
    function flush_block(   i, has) {
      has = 0
      for (i = 1; i <= n; i++) if (buf[i] ~ /proxy_pass/) { has = 1; break }
      print buf[1]
      if (has) { print "    " begin; print inc; print "    " end; inserted++ }
      for (i = 2; i <= n; i++) print buf[i]
      n = 0; inblock = 0
    }
    {
      line = $0
      stripped = line; sub(/#.*/, "", stripped)
      if (!inblock && depth == 0 && stripped ~ /^[[:space:]]*server[[:space:]]*\{/) { inblock = 1; n = 0 }
      if (inblock) { buf[++n] = line } else { print line }
      o = gsub(/\{/, "{", stripped); c = gsub(/\}/, "}", stripped)
      depth += o - c
      if (inblock && depth == 0) flush_block()
    }
    END { if (inblock) { print "BARRIER_RENDER_ERROR=unterminated_server_block" > "/dev/stderr"; exit 3 }
          if (inserted < 1) { print "BARRIER_RENDER_ERROR=no_proxy_server_block" > "/dev/stderr"; exit 4 } }
  ' "$site"
}

# Remove managed include block(s) (exact marker lines + include line).
barrier_render_site_without_include() {
  local site=$1
  awk -v begin="    ${BARRIER_MARK_BEGIN}" -v end="    ${BARRIER_MARK_END}" '
    $0 == begin { skip = 1; next }
    skip && $0 == end { skip = 0; next }
    skip { next }
    { print }
  ' "$site"
}

barrier_site_has_include() { grep -qF "SYNQDRIVE_BILLING_CUTOVER_BARRIER" "$1"; }

barrier_write_state() {
  local k
  umask 077
  : >"$(barrier_state_file)"
  for k in "$@"; do echo "$k" >>"$(barrier_state_file)"; done
}

barrier_state_get() {
  local key=$1 f
  f="$(barrier_state_file)"
  [[ -f "$f" ]] || return 1
  grep -m1 "^${key}=" "$f" | cut -d= -f2-
}

# Atomic replace preserving mode/owner of the original.
barrier_atomic_replace() {
  local target=$1 content_file=$2 tmp
  tmp="$(mktemp "${target}.barrier.XXXXXX")"
  cp -p "$target" "$tmp"
  cat "$content_file" >"$tmp"
  mv -f "$tmp" "$target"
}

barrier_rollback_files() {
  local site=$1 backup=$2
  rm -f "$(barrier_map_path)" "$(barrier_server_path)"
  rmdir "$(barrier_server_dir)" 2>/dev/null || true
  if [[ -n "$backup" && -f "$backup" ]]; then
    barrier_atomic_replace "$site" "$backup"
  fi
}

billing_pricebook_cutover_barrier_enable() {
  local retry_after="${BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS:-300}"
  local ops_dir site map_path server_path state_dir backup site_sha_before tmp_render
  ops_dir="${BILLING_CUTOVER_OPS_DIR:?BILLING_CUTOVER_OPS_DIR required}"
  site="$(barrier_site_path)"
  map_path="$(barrier_map_path)"
  server_path="$(barrier_server_path)"
  state_dir="$(barrier_state_dir)"

  if [[ ! "$retry_after" =~ ^[0-9]+$ ]] || [[ "$retry_after" -lt 1 || "$retry_after" -gt 3600 ]]; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=invalid_retry_after value=${retry_after}" >&2
    return 1
  fi
  if [[ "${DRY_RUN:-0}" == "1" ]]; then
    echo "DRY_RUN=1 would: backup ${site}; write ${map_path} (http map) and ${server_path} (server include); insert managed include into proxy server{} blocks; nginx -t; reload"
    return 0
  fi
  barrier_require_root || return 1

  [[ -f "$site" ]] || { echo "BILLING_CUTOVER_BARRIER=FAIL reason=site_missing path=${site}" >&2; return 1; }
  if barrier_site_has_include "$site" || [[ -f "$map_path" ]] || [[ -f "$server_path" ]]; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=already_installed (run barrier-disable first)" >&2
    return 1
  fi
  if ! barrier_nginx_test >/dev/null 2>&1; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=baseline_nginx_t_failed (fix nginx before enabling barrier)" >&2
    return 1
  fi

  mkdir -p "$state_dir" "$state_dir/nginx-backup"
  chmod 700 "$state_dir" 2>/dev/null || true
  backup="${state_dir}/nginx-backup/site.$(date -u +%Y%m%dT%H%M%SZ).conf"
  cp -p "$site" "$backup"
  site_sha_before="$(barrier_sha256 "$site")"

  tmp_render="$(mktemp)"
  if ! barrier_render_site_with_include "$site" "$server_path" >"$tmp_render"; then
    rm -f "$tmp_render"
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=site_render_failed" >&2
    return 1
  fi

  mkdir -p "$(dirname "$map_path")" "$(barrier_server_dir)"
  install -m 644 "${ops_dir}/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl" "$map_path"
  sed "s/__RETRY_AFTER_SECONDS__/${retry_after}/g" "${ops_dir}/billing-pricebook-cutover-nginx-barrier.server.conf.tmpl" >"$server_path"
  chmod 644 "$server_path"
  barrier_atomic_replace "$site" "$tmp_render"
  rm -f "$tmp_render"

  if ! barrier_nginx_test; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=nginx_t_failed_after_install — rolling back" >&2
    barrier_rollback_files "$site" "$backup"
    return 1
  fi
  if ! barrier_nginx_reload; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=reload_failed — rolling back" >&2
    barrier_rollback_files "$site" "$backup"
    barrier_nginx_test >/dev/null 2>&1 && barrier_nginx_reload || true
    return 1
  fi

  barrier_write_state \
    "SITE_PATH=${site}" \
    "SITE_SHA256_BEFORE=${site_sha_before}" \
    "SITE_BACKUP=${backup}" \
    "RETRY_AFTER_SECONDS=${retry_after}" \
    "ENABLED_AT_UTC=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  date -u +%Y-%m-%dT%H:%M:%SZ >"$(barrier_marker)"
  echo "BILLING_CUTOVER_EXTERNAL_BARRIER=ENABLED site=${site} retry_after=${retry_after} site_sha256_before=${site_sha_before:0:16}"
}

billing_pricebook_cutover_barrier_disable() {
  local site map_path server_path tmp_render expected_sha actual_sha backup
  site="$(barrier_site_path)"
  map_path="$(barrier_map_path)"
  server_path="$(barrier_server_path)"
  if [[ "${DRY_RUN:-0}" == "1" ]]; then
    echo "DRY_RUN=1 would: remove managed include from ${site}; remove ${map_path} ${server_path}; nginx -t; reload; compare site sha256"
    return 0
  fi
  barrier_require_root || return 1

  expected_sha="$(barrier_state_get SITE_SHA256_BEFORE 2>/dev/null || true)"
  backup="$(barrier_state_get SITE_BACKUP 2>/dev/null || true)"

  if [[ -f "$site" ]] && barrier_site_has_include "$site"; then
    tmp_render="$(mktemp)"
    barrier_render_site_without_include "$site" >"$tmp_render"
    barrier_atomic_replace "$site" "$tmp_render"
    rm -f "$tmp_render"
  fi
  rm -f "$map_path" "$server_path"
  rmdir "$(barrier_server_dir)" 2>/dev/null || true

  if ! barrier_nginx_test; then
    echo "BILLING_CUTOVER_BARRIER=FAIL reason=nginx_t_failed_after_removal" >&2
    if [[ -n "$backup" && -f "$backup" ]]; then
      echo "Pre-enable site backup available: ${backup}" >&2
    fi
    return 1
  fi
  barrier_nginx_reload || { echo "BILLING_CUTOVER_BARRIER=FAIL reason=reload_failed_after_removal" >&2; return 1; }
  rm -f "$(barrier_marker)"

  if [[ -n "$expected_sha" && -f "$site" ]]; then
    actual_sha="$(barrier_sha256 "$site")"
    if [[ "$actual_sha" != "$expected_sha" ]]; then
      echo "BILLING_CUTOVER_EXTERNAL_BARRIER=DISABLED site_restore=DRIFT expected=${expected_sha:0:16} actual=${actual_sha:0:16} (barrier removed; site differs from pre-enable capture — review ${backup:-state backup})" >&2
      return "$BARRIER_EXIT_SITE_DRIFT"
    fi
    echo "BILLING_CUTOVER_EXTERNAL_BARRIER=DISABLED site_restore=EXACT sha256=${actual_sha:0:16}"
    return 0
  fi
  echo "BILLING_CUTOVER_EXTERNAL_BARRIER=DISABLED site_restore=UNVERIFIED (no pre-enable state)"
}

# Black-box verification against the public (or local) base URL.
# expect=on  : covered mutation => 503 + JSON code + Retry-After; GET health 200; covered GET != 503;
#              OPTIONS covered != 503; uncovered mutation != 503
# expect=off : covered mutation != 503
billing_pricebook_cutover_barrier_verify() {
  local expect=${1:-on}
  local base="${BILLING_CUTOVER_BARRIER_BASE_URL:-${SYNQDRIVE_EXTERNAL_HEALTH_URL:-https://app.synqdrive.eu/api/v1/health}}"
  base="${base%/api/v1/health}"
  base="${base%/}"
  local covered="${base}/api/v1/admin/billing/pricebooks/00000000-0000-0000-0000-000000000099/versions"
  local uncovered="${base}/api/v1/__billing_cutover_barrier_probe_uncovered__"
  local health="${base}/api/v1/health"
  local hdr body code
  hdr="$(mktemp)"; body="$(mktemp)"
  local curl_opts=(-sS --max-time 15)
  [[ -n "${BILLING_CUTOVER_BARRIER_CURL_OPTS:-}" ]] && read -r -a curl_opts <<<"${BILLING_CUTOVER_BARRIER_CURL_OPTS}"

  _bv_code() { curl "${curl_opts[@]}" -o /dev/null -w '%{http_code}' "$@" 2>/dev/null || echo 000; }

  if [[ "$expect" == "on" ]]; then
    # Graceful reload: old workers may still answer briefly. Require consecutive 503s before the strict probes.
    local attempt=0 consecutive=0 max_attempts="${BILLING_CUTOVER_BARRIER_VERIFY_RETRIES:-60}" need="${BILLING_CUTOVER_BARRIER_VERIFY_CONSECUTIVE:-6}"
    while :; do
      code="$(curl "${curl_opts[@]}" -D "$hdr" -o "$body" -w '%{http_code}' -X PUT -H 'Content-Type: application/json' -d '{}' "$covered" 2>/dev/null || echo 000)"
      attempt=$((attempt + 1))
      if [[ "$code" == "503" ]]; then consecutive=$((consecutive + 1)); else consecutive=0; fi
      [[ "$consecutive" -ge "$need" || "$attempt" -ge "$max_attempts" ]] && break
      sleep 0.25
    done
    [[ "$consecutive" -ge "$need" ]] && code=503 || code="${code:-000}"
    if [[ "$code" != "503" ]]; then echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL covered_mutation_http=${code} (want 503)" >&2; rm -f "$hdr" "$body"; return 1; fi
    if ! grep -q 'PRICEBOOK_MUTATIONS_DRAINING' "$body"; then echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL body_missing_code" >&2; rm -f "$hdr" "$body"; return 1; fi
    local ra ct
    ra="$(awk -F': ' 'tolower($1)=="retry-after" {print $2; exit}' "$hdr" | tr -d '\r')"
    ct="$(awk -F': ' 'tolower($1)=="content-type" {print $2; exit}' "$hdr" | tr -d '\r')"
    if [[ -z "$ra" ]]; then echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL retry_after_header_missing" >&2; rm -f "$hdr" "$body"; return 1; fi
    if [[ "$ct" != application/json* ]]; then echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL content_type=${ct}" >&2; rm -f "$hdr" "$body"; return 1; fi
    for m in POST PATCH DELETE; do
      code="$(_bv_code -X "$m" "$covered")"
      [[ "$code" == "503" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL covered_${m}_http=${code}" >&2; rm -f "$hdr" "$body"; return 1; }
    done
    code="$(_bv_code -X POST "${base}/API/V1/Admin/Billing/PriceBooks/x/versions")"
    [[ "$code" == "503" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL case_insensitive_path_http=${code}" >&2; rm -f "$hdr" "$body"; return 1; }
    code="$(_bv_code -X POST "${base}/api/v1/admin/billing/organizations/00000000-0000-0000-0000-000000000001/subscription/price-version")"
    [[ "$code" == "503" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL subscription_path_http=${code}" >&2; rm -f "$hdr" "$body"; return 1; }
    code="$(_bv_code "$health")"
    [[ "$code" == "200" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL get_health_http=${code} (want 200)" >&2; rm -f "$hdr" "$body"; return 1; }
    code="$(_bv_code "$covered")"
    [[ "$code" != "503" && "$code" != "000" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL covered_get_http=${code} (GET must not be 503)" >&2; rm -f "$hdr" "$body"; return 1; }
    code="$(_bv_code -X OPTIONS "$covered")"
    [[ "$code" != "503" && "$code" != "000" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL covered_options_http=${code}" >&2; rm -f "$hdr" "$body"; return 1; }
    code="$(_bv_code -X POST "$uncovered")"
    [[ "$code" != "503" && "$code" != "000" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL uncovered_mutation_http=${code} (barrier too broad)" >&2; rm -f "$hdr" "$body"; return 1; }
    rm -f "$hdr" "$body"
    echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=PASS expect=on mutation=503 retry_after=${ra} get_health=200 covered_get_not_503 uncovered_mutation_not_503"
    return 0
  fi

  local off_attempt=0 off_ok=0 off_max="${BILLING_CUTOVER_BARRIER_VERIFY_RETRIES:-60}" off_need="${BILLING_CUTOVER_BARRIER_VERIFY_CONSECUTIVE:-6}"
  while :; do
    code="$(_bv_code -X PUT -H 'Content-Type: application/json' -d '{}' "$covered")"
    off_attempt=$((off_attempt + 1))
    if [[ "$code" != "503" ]]; then off_ok=$((off_ok + 1)); else off_ok=0; fi
    [[ "$off_ok" -ge "$off_need" || "$off_attempt" -ge "$off_max" ]] && break
    sleep 0.25
  done
  rm -f "$hdr" "$body"
  if [[ "$off_ok" -lt "$off_need" ]]; then echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL expect=off covered_mutation_still_503" >&2; return 1; fi
  code="$(_bv_code "$health")"
  [[ "$code" == "200" ]] || { echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=FAIL expect=off get_health_http=${code}" >&2; return 1; }
  echo "BILLING_CUTOVER_EXTERNAL_BARRIER_VERIFY=PASS expect=off"
}
