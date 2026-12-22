import { logger } from "../lib/logger.ts";
import { fail, getInput, printVerbatim, setOutput } from "./actions.ts";
import { parseCommit } from "./commits.ts";
import { listContributors } from "./contributors.ts";
import { listCommits } from "./git.ts";
import { renderNotes } from "./notes.ts";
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

function main(): void {
  const repository = process.env.GITHUB_REPOSITORY;
  if (!repository) {
    throw new Error("GITHUB_REPOSITORY is not set.");
  }
  const serverUrl = process.env.GITHUB_SERVER_URL || "https://github.com";

  const range = findRange(resolveTag(), getInput("previous-tag"));
  const { tag, previousTag } = range;
  const commits = listCommits(range.previousCommit, range.commit);
  logger.info(
    previousTag
      ? `Range: ${previousTag} to ${tag}, commits: ${commits.length}`
      : `Range: first release, up to ${tag}, commits: ${commits.length}`,
  );

  const notes = renderNotes({
    tag,
    previousTag,
    repositoryUrl: `${serverUrl}/${repository}`,
    commits: commits.map(parseCommit),
    contributors: listContributors(commits, serverUrl),
  });
  printVerbatim(notes);
  setOutput("notes", notes);
  setOutput("tag", tag);
  setOutput("previous-tag", previousTag ?? "");
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
