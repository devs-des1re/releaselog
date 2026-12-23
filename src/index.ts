import { logger } from "../lib/logger.ts";
import { fail, getInput, printVerbatim, setOutput } from "./actions.ts";
import { selectCommits } from "./commits.ts";
import { loadConfig } from "./config.ts";
import {
  identifyAuthor,
  listContributors,
  type Contributor,
} from "./contributors.ts";
import { getCommitDate, listAuthorEmails, listCommits } from "./git.ts";
import { renderRelease } from "./notes.ts";
import { listPlaceholders } from "./placeholders.ts";
import { findRange } from "./range.ts";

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

function findNewContributors(
  contributors: Contributor[],
  previousCommit: string,
  serverUrl: string,
): Contributor[] {
  const known = new Set(
    listAuthorEmails(previousCommit).map(
      (email) => identifyAuthor("", email, serverUrl).key,
    ),
  );
  return contributors.filter(({ key }) => !known.has(key));
}

function main(): void {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository) {
    throw new Error("GITHUB_REPOSITORY is not set.");
  }
  const serverUrl = process.env.GITHUB_SERVER_URL || "https://github.com";

  const config = loadConfig(getInput("config"));
  const range = findRange(resolveTag(), getInput("previous-tag"));
  const { tag, commit, previousTag, previousCommit } = range;
  const commits = selectCommits(
    listCommits(previousCommit, commit, !config.exclude.merges),
    config,
    serverUrl,
  );
  logger.info(
    previousTag
      ? `Range: ${previousTag} to ${tag}, commits: ${commits.length}`
      : `Range: first release, up to ${tag}, commits: ${commits.length}`,
  );

  const contributors = listContributors(commits.map(({ author }) => author));
  const { title, notes } = renderRelease(
    {
      tag,
      previousTag,
      date: getCommitDate(commit),
      serverUrl,
      repository,
      commits,
      contributors,
      newContributors:
        previousCommit &&
        listPlaceholders(config.template).has("new_contributors")
          ? findNewContributors(contributors, previousCommit, serverUrl)
          : [],
    },
    config,
  );
  printVerbatim(`Title: ${title}\n\n${notes}`);
  setOutput("notes", notes);
  setOutput("tag", tag);
  setOutput("previous-tag", previousTag ?? "");
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
