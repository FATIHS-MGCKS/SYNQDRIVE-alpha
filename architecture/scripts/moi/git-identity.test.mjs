import assert from 'node:assert/strict';
import test from 'node:test';
import { moiGitEnv, resolveMoiGitIdentity } from './git-identity.mjs';

test('resolveMoiGitIdentity uses MOI defaults without repo git config', () => {
  const prevName = process.env.MOI_GIT_AUTHOR_NAME;
  const prevEmail = process.env.MOI_GIT_AUTHOR_EMAIL;
  delete process.env.MOI_GIT_AUTHOR_NAME;
  delete process.env.MOI_GIT_AUTHOR_EMAIL;
  try {
    const id = resolveMoiGitIdentity();
    assert.ok(id.name.length > 0);
    assert.ok(id.email.includes('@'));
    const env = moiGitEnv({ PATH: process.env.PATH });
    assert.equal(env.GIT_AUTHOR_NAME, id.name);
    assert.equal(env.GIT_COMMITTER_EMAIL, id.email);
  } finally {
    if (prevName !== undefined) process.env.MOI_GIT_AUTHOR_NAME = prevName;
    else delete process.env.MOI_GIT_AUTHOR_NAME;
    if (prevEmail !== undefined) process.env.MOI_GIT_AUTHOR_EMAIL = prevEmail;
    else delete process.env.MOI_GIT_AUTHOR_EMAIL;
  }
});