import { warn } from "./actions.ts";
import type { Commit } from "./commits.ts";
import { readOptionalFile, type Config } from "./config.ts";
import type { Contributor } from "./contributors.ts";
import { encodePath, escapeMarkdown } from "./markdown.ts";
import {
  checkPlaceholders,
  fill,
  listPlaceholders,
  TEXT_PLACEHOLDERS,
  type Values,
} from "./placeholders.ts";

export interface Release {
  tag: string;
  previousTag?: string;
  date: string;
  serverUrl: string;
  repository: string;
  commits: Commit[];
  contributors: Contributor[];
  newContributors: Contributor[];
}

function countCommits(count: number): string {
  return `${count} ${count === 1 ? "commit" : "commits"}`;
}

function formatAuthor({
  name,
  login,
}: Pick<Contributor, "name" | "login">): string {
  return login ? `@${login}` : escapeMarkdown(name);
}

function getTextValues(release: Release): Values {
  const { tag, previousTag, date, serverUrl, repository } = release;
  const [owner = "", repo = ""] = repository.split("/");
  const repositoryUrl = `${serverUrl}/${repository}`;
  return {
    tag,
    version: tag.replace(/^v(?=\d)/, ""),
    previous_tag: previousTag ?? "",
    date,
    owner,
    repo,
    repo_url: repositoryUrl,
    compare_url: previousTag
      ? `${repositoryUrl}/compare/${encodePath(previousTag)}...${encodePath(tag)}`
      : `${repositoryUrl}/commits/${encodePath(tag)}`,
  };
}

function getCommitValues(commit: Commit, repositoryUrl: string): Values {
  const { sha, prefix, type, scope, description, pullRequest, author } = commit;
  return {
    description: escapeMarkdown(description),
    prefix: escapeMarkdown(prefix ?? ""),
    scope: scope ? `**${escapeMarkdown(scope)}:** ` : "",
    type: type ?? "",
    sha: `[${sha.slice(0, 7)}](${repositoryUrl}/commit/${sha})`,
    pr: pullRequest
      ? ` ([#${pullRequest}](${repositoryUrl}/pull/${pullRequest}))`
      : "",
    author: formatAuthor(author),
  };
}

function groupCommits(
  commits: Commit[],
  sections: Config["sections"],
): Map<string, Commit[]> {
  const groups = new Map(
    Array.from(sections.keys(), (title): [string, Commit[]] => [title, []]),
  );
  const findSection = (type: string | undefined) =>
    Array.from(sections).find(([, types]) => type && types.includes(type))?.[0];

  const unmatched: Commit[] = [];
  for (const commit of commits) {
    const title =
      (commit.breaking ? findSection("breaking") : undefined) ??
      findSection(commit.type) ??
      findSection("*");
    const group = title === undefined ? unmatched : groups.get(title);
    group?.push(commit);
  }

  if (unmatched.length > 0) {
    const types = new Set(unmatched.map(({ type }) => type ?? "no type"));
    warn(
      `${countCommits(unmatched.length)} left out because no section lists the type: ${[...types].sort().join(", ")}. Add a section with "*" for the rest, or list the types in exclude.types.`,
    );
  }
  return groups;
}

function checkTemplate(template: string, groups: Map<string, Commit[]>): void {
  const used = listPlaceholders(template);
  for (const [title, commits] of groups) {
    const isNamed = used.has(`changes:${title}`);
    if (commits.length === 0 || used.has("changes") !== isNamed) {
      continue;
    }
    warn(
      isNamed
        ? `The template lists "${title}" twice, through {changes} and {changes:${title}}.`
        : `The template leaves out "${title}", which has ${countCommits(commits.length)}.`,
    );
  }
}

export function renderRelease(release: Release, config: Config) {
  const { template, formats } = config;
  const text = getTextValues(release);
  const repositoryUrl = `${release.serverUrl}/${release.repository}`;

  const format = (name: keyof Config["formats"], values: Values = {}) =>
    fill(formats[name], { ...text, ...values });

  const formatContributors = (
    list: "contributors" | "new_contributors",
    item: "contributor" | "new_contributor",
    contributors: Contributor[],
  ) => {
    if (contributors.length === 0) {
      return "";
    }
    const items = contributors.map((contributor) =>
      format(item, {
        author: formatAuthor(contributor),
        commits: countCommits(contributor.commits),
      }),
    );
    return format(list, { items: items.join("\n") });
  };

  const readHighlights = () => {
    const path = fill(config.highlights, text);
    const highlights = readOptionalFile(path)?.trim() ?? "";
    checkPlaceholders(highlights, path, TEXT_PLACEHOLDERS);
    return fill(highlights, text);
  };

  const groups = groupCommits(release.commits, config.sections);
  checkTemplate(template, groups);
  const sections = Array.from(groups, ([title, commits]): [string, string] => {
    const items = commits.map((commit) =>
      format("commit", getCommitValues(commit, repositoryUrl)),
    );
    return [
      title,
      items.length > 0
        ? format("section", { title, items: items.join("\n") })
        : "",
    ];
  });

  const blocks: Values = {
    intro: fill(config.intro, text),
    outro: fill(config.outro, text),
    changes:
      sections
        .map(([, section]) => section)
        .filter(Boolean)
        .join("\n\n") || format("empty"),
    ...Object.fromEntries(
      sections.map(([title, section]) => [`changes:${title}`, section]),
    ),
    contributors: formatContributors(
      "contributors",
      "contributor",
      release.contributors,
    ),
    new_contributors: formatContributors(
      "new_contributors",
      "new_contributor",
      release.newContributors,
    ),
    highlights: listPlaceholders(template).has("highlights")
      ? readHighlights()
      : "",
    diff: format(release.previousTag ? "diff" : "first_release_diff"),
  };

  return {
    compareUrl: text.compare_url ?? "",
    title: fill(config.title, text)
      .replace(/\s*\n\s*/g, " ")
      .trim(),
    notes: fill(template, { ...text, ...blocks }).replace(/^\n+|\n+$/g, ""),
  };
}
