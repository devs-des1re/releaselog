import type { Commit } from "./commits.ts";
import type { Contributor } from "./contributors.ts";
import { encodePath, escapeMarkdown } from "./markdown.ts";

export interface Release {
  tag: string;
  previousTag?: string;
  repositoryUrl: string;
  commits: Commit[];
  contributors: Contributor[];
}

const BREAKING = "Breaking Changes";
const OTHER = "Other Changes";
const SECTIONS: Record<string, string[]> = {
  [BREAKING]: [],
  Features: ["feat", "feature"],
  "Bug Fixes": ["fix", "bugfix", "hotfix"],
  [OTHER]: [],
};

function findSection({ breaking, type }: Commit): string {
  if (breaking) {
    return BREAKING;
  }
  const match = Object.entries(SECTIONS).find(
    ([, types]) => type && types.includes(type),
  );
  return match?.[0] ?? OTHER;
}

function renderCommit(commit: Commit, repositoryUrl: string): string {
  const { sha, scope, description, pullRequest } = commit;
  const prefix = scope ? `**${escapeMarkdown(scope)}:** ` : "";
  const link = `([${sha.slice(0, 7)}](${repositoryUrl}/commit/${sha}))`;
  const suffix = pullRequest
    ? ` ([#${pullRequest}](${repositoryUrl}/pull/${pullRequest}))`
    : "";
  return `- ${prefix}${escapeMarkdown(description)} ${link}${suffix}`;
}

function renderContributor({ name, login, commits }: Contributor): string {
  const author = login ? `@${login}` : escapeMarkdown(name);
  return `- ${author} (${commits} ${commits === 1 ? "commit" : "commits"})`;
}

function renderDiff({ tag, previousTag, repositoryUrl }: Release): string {
  if (!previousTag) {
    return `**All commits:** [${escapeMarkdown(tag)}](${repositoryUrl}/commits/${encodePath(tag)})`;
  }
  const label = `${escapeMarkdown(previousTag)}...${escapeMarkdown(tag)}`;
  const path = `${encodePath(previousTag)}...${encodePath(tag)}`;
  return `**Full diff:** [${label}](${repositoryUrl}/compare/${path})`;
}

export function renderNotes(release: Release): string {
  const { commits, contributors, repositoryUrl } = release;
  const blocks = ["## Changelog"];
  for (const title of Object.keys(SECTIONS)) {
    const items = commits
      .filter((commit) => findSection(commit) === title)
      .map((commit) => renderCommit(commit, repositoryUrl));
    if (items.length > 0) {
      blocks.push(`### ${title}`, items.join("\n"));
    }
  }
  if (commits.length === 0) {
    blocks.push("No changes in this release.");
  }
  if (contributors.length > 0) {
    blocks.push("### Authors", contributors.map(renderContributor).join("\n"));
  }
  blocks.push(renderDiff(release));
  return blocks.join("\n\n");
}
