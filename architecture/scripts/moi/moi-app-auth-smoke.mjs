#!/usr/bin/env node
/**
 * Live GitHub App authentication smoke (O-05). No secrets in output.
 */
import {
  createAppJwt,
  createInstallationAccessToken,
  githubAppFetch,
  githubInstallationFetch,
} from './github-app-lib.mjs';

const EXPECTED_REPO = process.env.MOI_EXPECTED_REPOSITORY || 'FATIHS-MGCKS/SYNQDRIVE-alpha';

const FORBIDDEN_PERMISSIONS = ['administration', 'workflows', 'organization_administration'];
const REQUIRED_PERMISSIONS = {
  contents: new Set(['read', 'write']),
  pull_requests: new Set(['read', 'write']),
  metadata: new Set(['read']),
  actions: new Set(['read']),
  checks: new Set(['read']),
};

function validatePermissionMatrix(perms) {
  for (const key of FORBIDDEN_PERMISSIONS) {
    if (perms[key]) {
      throw new Error(`forbidden permission present: ${key}=${perms[key]}`);
    }
  }
  for (const [key, allowed] of Object.entries(REQUIRED_PERMISSIONS)) {
    const value = perms[key];
    if (!value || !allowed.has(value)) {
      throw new Error(`permission matrix mismatch: ${key}=${value ?? 'missing'}`);
    }
  }
}

async function main() {
  const appId = process.env.MOI_APP_ID;
  const installationId = process.env.MOI_INSTALLATION_ID;
  const pem = process.env.MOI_APP_PRIVATE_KEY;
  const liveRequired = process.env.MOI_AUTH_LIVE_REQUIRED === '1';

  if (!pem || !appId || !installationId) {
    console.log('moi-app-auth-smoke: SKIP_PREPROVISION credentials_unset');
    if (liveRequired) {
      throw new Error('MOI_AUTH_LIVE_REQUIRED=1 but credentials missing');
    }
    return;
  }

  const jwt = createAppJwt({ appId, privateKeyPem: pem });
  const app = await githubAppFetch(jwt, '/app');
  if (String(app.id) !== String(appId)) {
    throw new Error(`App id mismatch: api=${app.id} expected=${appId}`);
  }

  const install = await githubAppFetch(jwt, `/app/installations/${installationId}`);
  if (String(install.id) !== String(installationId)) {
    throw new Error(`Installation id mismatch: api=${install.id}`);
  }

  if (install.repository_selection === 'all') {
    throw new Error('installation must be repository-scoped (not all repositories)');
  }

  validatePermissionMatrix(install.permissions || {});

  const { token, expires_at } = await createInstallationAccessToken(jwt, installationId);
  if (!expires_at) {
    throw new Error('missing expires_at on installation token');
  }

  const repos = await githubInstallationFetch(
    token,
    `/installation/repositories?per_page=100`,
  );
  const names = (repos.repositories || []).map((r) => r.full_name);
  if (names.length !== 1 || names[0] !== EXPECTED_REPO) {
    throw new Error(
      `repository scope mismatch: got [${names.join(', ')}] expected only ${EXPECTED_REPO}`,
    );
  }

  void token;
  console.log(
    `moi-app-auth-smoke: LIVE_AUTH_SUCCESS app_id=${appId} installation_id=${installationId} repo_scope=1 expires_at=${expires_at}`,
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});