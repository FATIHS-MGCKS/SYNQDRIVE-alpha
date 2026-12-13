/**
 * Process-scoped git author/committer for MOI integration commits (no repo git config).
 */
const DEFAULT_NAME = 'SynqDrive MOI Integration';
const DEFAULT_EMAIL = 'moi-integration@noreply.synqdrive.local';

/**
 * @returns {{ name: string; email: string }}
 */
export function resolveMoiGitIdentity() {
  const name = (process.env.MOI_GIT_AUTHOR_NAME || DEFAULT_NAME).trim();
  const email = (process.env.MOI_GIT_AUTHOR_EMAIL || DEFAULT_EMAIL).trim();
  if (!name || !email) {
    throw new Error(
      'MOI git identity incomplete: set MOI_GIT_AUTHOR_NAME and MOI_GIT_AUTHOR_EMAIL or use MOI defaults',
    );
  }
  return { name, email };
}

/**
 * Environment variables for git commit-tree / commit without touching global config.
 * @param {NodeJS.ProcessEnv} [base]
 */
export function moiGitEnv(base = process.env) {
  const { name, email } = resolveMoiGitIdentity();
  return {
    ...base,
    GIT_AUTHOR_NAME: name,
    GIT_AUTHOR_EMAIL: email,
    GIT_COMMITTER_NAME: name,
    GIT_COMMITTER_EMAIL: email,
  };
}