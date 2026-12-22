import type { RawCommit } from "./git.ts";

export interface Commit {
  sha: string;
  type?: string;
  scope?: string;
  description: string;
  pullRequest?: string;
  breaking: boolean;
}

const CONVENTIONAL = /^([a-z][\w-]*)(?:\(([^()]*)\))?(!)?:\s*(.+)$/i;
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE:\s/m;
const TRAILING_PULL_REQUEST = /^(.*\S)\s*\(#(\d+)\)$/;

const KNOWN_TYPES = new Set([
  "feat",
  "feature",
  "fix",
  "bugfix",
  "hotfix",
  "perf",
  "refactor",
  "docs",
  "style",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
]);

export function parseCommit({ sha, subject, body }: RawCommit): Commit {
  const commit: Commit = {
    sha,
    description: subject.trim() || "No commit message",
    breaking: BREAKING_FOOTER.test(body),
  };

  const [, prefix, scope, bang, rest] =
    CONVENTIONAL.exec(commit.description) ?? [];
  const type = prefix?.toLowerCase();
  if (type && rest && (KNOWN_TYPES.has(type) || scope || bang)) {
    commit.type = type;
    commit.scope = scope?.trim() || undefined;
    commit.description = rest;
    commit.breaking ||= Boolean(bang);
  }

  const [, description, pullRequest] =
    TRAILING_PULL_REQUEST.exec(commit.description) ?? [];
  if (description && pullRequest) {
    commit.description = description;
    commit.pullRequest = pullRequest;
  }
  return commit;
}
