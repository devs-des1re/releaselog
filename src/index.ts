import { logger } from "../lib/logger.ts";
import {
  fail,
  getBooleanInput,
  getInput,
  printVerbatim,
  setOutput,
  writeSummary,
} from "./actions.ts";
import { updateChangelog } from "./changelog.ts";
import { selectCommits } from "./commits.ts";
import { loadConfig, type Config } from "./config.ts";
import {
  findNewContributors,
  listContributors,
  resolveLogins,
} from "./contributors.ts";
import { getCommitDate, listCommits } from "./git.ts";
import { createClient } from "./github.ts";
import { escapeMarkdown } from "./markdown.ts";
import { renderRelease } from "./notes.ts";
import { listPlaceholders } from "./placeholders.ts";
import { limitBody, publishRelease } from "./publish.ts";
import { findRange, parseVersion } from "./range.ts";

function resolveTag(): string {
  const input = getInput("tag");
  if (input) {
    return input;
  }
  const ref = process.env.GITHUB_REF ?? "";
  if (ref.startsWith("refs/tags/")) {
    return ref.slice("refs/tags/".length);
  }
  throw new Error(
    "No tag to release. Run the action on a tag push or set the tag input.",
  );
}

function isPrerelease(tag: string): boolean {
  if ((getInput("prerelease") || "auto").toLowerCase() === "auto") {
    return (parseVersion(tag)?.prerelease.length ?? 0) > 0;
  }
  return getBooleanInput("prerelease", ["auto"]);
}

function showsAuthors({ template, formats }: Config): boolean {
  const blocks = listPlaceholders(template);
  return (
    blocks.has("contributors") ||
    blocks.has("new_contributors") ||
    listPlaceholders(formats.commit).has("author")
  );
}

async function main(): Promise<void> {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository) {
    throw new Error("GITHUB_REPOSITORY is not set.");
  }
  const serverUrl = process.env.GITHUB_SERVER_URL || "https://github.com";
  const apiUrl = process.env.GITHUB_API_URL || "https://api.github.com";
  const token = getInput("token");
  const client = token ? createClient(apiUrl, token) : undefined;

  const requestedTag = resolveTag();
  const draft = getBooleanInput("draft");
  const dryRun = getBooleanInput("dry-run");
  const prerelease = isPrerelease(requestedTag);
  const config = loadConfig(getInput("config"));

  const range = findRange(requestedTag, getInput("previous-tag"), {
    main: getInput("main-branch"),
    dev: getInput("dev-branch"),
  });
  const { tag, commit, previousTag, previousCommit } = range;
  const selected = selectCommits(
    listCommits(previousCommit, commit, !config.exclude.merges),
    config,
    serverUrl,
  );
  logger.info(
    previousTag
      ? `Range: ${previousTag} to ${tag}, commits: ${selected.length}`
      : `Range: first release, up to ${tag}, commits: ${selected.length}`,
  );

  const commits =
    client && showsAuthors(config)
      ? await resolveLogins(selected, client, repository)
      : selected;
  const contributors = listContributors(commits.map(({ author }) => author));
  const newContributors =
    previousCommit && listPlaceholders(config.template).has("new_contributors")
      ? await findNewContributors(
          contributors,
          previousCommit,
          serverUrl,
          client,
          repository,
        )
      : [];

  const { title, notes, compareUrl } = renderRelease(
    {
      tag,
      previousTag,
      date: getCommitDate(commit),
      serverUrl,
      repository,
      commits,
      contributors,
      newContributors,
    },
    config,
  );
  const body = limitBody(notes, compareUrl);
  printVerbatim(`Title: ${title}\n\n${body}`);
  setOutput("notes", body);
  setOutput("tag", tag);
  setOutput("previous-tag", previousTag ?? "");
  writeSummary(`# ${escapeMarkdown(title || tag)}\n\n${body}\n`);

  const changelogFile = getInput("changelog-file");
  if (changelogFile) {
    updateChangelog(changelogFile, tag, title, notes);
    logger.info(`Added the notes to ${changelogFile}`);
  }

  if (dryRun) {
    logger.info("Dry run, so nothing was published");
    return;
  }
  if (!client) {
    throw new Error("The token input is empty, so nothing was published.");
  }
  const url = await publishRelease(client, repository, {
    tag,
    title,
    body,
    draft,
    prerelease,
  });
  setOutput("release-url", url);
  logger.info(`Release: ${url}`);
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});
