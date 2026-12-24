import type { Config } from "./config.ts";
import { identifyAuthor, type Author } from "./contributors.ts";
import type { RawCommit } from "./git.ts";

export interface ParsedCommit {
  sha: string;
  prefix?: string;
  type?: string;
  scope?: string;
  description: string;
  pullRequest?: string;
  breaking: boolean;
}

export interface Commit extends ParsedCommit {
  author: Author;
}

const CONVENTIONAL = /^([a-z][\w-]*)(?:\(([^()]*)\))?(!)?:\s*(.+)$/i;
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE:\s/m;
const TRAILING_PULL_REQUEST = /^(.*\S)\s*\(#(\d+)\)$/;

const KNOWN_TYPES = [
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
];

export function parseCommit(
  { sha, subject, body }: RawCommit,
  types: string[] = [],
): ParsedCommit {
  const commit: ParsedCommit = {
    sha,
    description: subject.trim() || "No commit message",
    breaking: BREAKING_FOOTER.test(body),
  };

  const [, prefix, scope, bang, rest] =
    CONVENTIONAL.exec(commit.description) ?? [];
  const type = prefix?.toLowerCase();
  const isKnown = [...KNOWN_TYPES, ...types].includes(type ?? "");
  if (type && rest && (isKnown || scope || bang)) {
    commit.type = type;
    commit.scope = scope?.trim() || undefined;
    commit.prefix = `${type}${commit.scope ? `(${commit.scope})` : ""}${bang ?? ""}: `;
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

export function selectCommits(
  commits: RawCommit[],
  { sections, exclude }: Pick<Config, "sections" | "exclude">,
  serverUrl: string,
): Commit[] {
  const types = [...sections.values(), exclude.types].flat();
  const isBot = ({ authorName, authorEmail }: RawCommit) =>
    /\[bot\]/i.test(`${authorName} ${authorEmail}`);
  return commits
    .filter((commit) => !(exclude.bots && isBot(commit)))
    .map((commit) => ({
      ...parseCommit(commit, types),
      author: identifyAuthor(commit.authorName, commit.authorEmail, serverUrl),
    }))
    .filter(
      ({ type, breaking }) =>
        breaking || !type || !exclude.types.includes(type),
    );
}
