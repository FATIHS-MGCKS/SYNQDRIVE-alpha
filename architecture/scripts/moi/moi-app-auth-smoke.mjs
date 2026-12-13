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

async function main() {
  const appId = process.env.MOI_APP_ID;
  const installationId = process.env.MOI_INSTALLATION_ID;
  const pem = process.env.MOI_APP_PRIVATE_KEY;

  if (!pem || !appId || !installationId) {
    console.log(
      'moi-app-auth-smoke: SKIP (set MOI_APP_ID, MOI_INSTALLATION_ID, MOI_APP_PRIVATE_KEY)',
    );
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

  const perms = install.permissions || {};
  const contents = perms.contents;
  const pullRequests = perms.pull_requests;
  if (contents !== 'write' && contents !== 'read') {
    throw new Error(`unexpected contents permission: ${contents}`);
  }
  if (pullRequests !== 'write' && pullRequests !== 'read') {
    throw new Error(`unexpected pull_requests permission: ${pullRequests}`);
  }
  if (perms.administration) {
    throw new Error('administration permission must not be granted');
  }

  void token;
  console.log(
    `moi-app-auth-smoke: OK app_id=${appId} installation_id=${installationId} repo_scope=1 contents=${contents} pull_requests=${pullRequests} expires_at=${expires_at}`,
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});