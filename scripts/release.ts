import { readFileSync } from "node:fs";
import { logger } from "../lib/logger.ts";
import { fail } from "../src/actions.ts";
import { findTagCommit, git } from "../src/git.ts";
import { compareVersions, parseVersion } from "../src/range.ts";

const RELEASE_TAG = /^v(\d+)\.\d+\.\d+(?:-(alpha|beta|rc)\.\d+)?$/;

function parseReleaseTag(tag: string) {
  const version = parseVersion(tag);
  const match = RELEASE_TAG.exec(tag);
  if (!version || !match) {
    return undefined;
  }
  const [, major, channel] = match;
  return { version, floatingTag: `v${major}${channel ? `-${channel}` : ""}` };
}

function requireReleaseTag(tag: string) {
  const release = parseReleaseTag(tag);
  if (!release) {
    throw new Error(
      `The tag "${tag}" is not a version such as v1.2.3 or v1.2.3-alpha.1. Accepted pre-releases: alpha, beta, rc.`,
    );
  }
  return release;
}

function check(tag: string): void {
  requireReleaseTag(tag);
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as {
    version: string;
  };
  if (tag !== `v${version}`) {
    throw new Error(
      `The tag "${tag}" does not match version ${version} in package.json.`,
    );
  }
  if (process.env.HAS_RELEASELOG_PAT !== "true") {
    throw new Error(
      "The RELEASELOG_PAT secret is missing. It needs Contents and Workflows write access to move the floating tag.",
    );
  }
  logger.info(`${tag} is ready to release.`);
}

function listRemoteTags(): Map<string, string> {
  return new Map(
    git("ls-remote", "--tags", "origin")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [sha = "", ref = ""] = line.split("\t");
        return [ref.slice("refs/tags/".length), sha];
      }),
  );
}

function moveFloatingTag(tag: string): void {
  const { version, floatingTag } = requireReleaseTag(tag);
  const commit = findTagCommit(tag);
  if (!commit) {
    throw new Error(`The tag "${tag}" does not exist in this checkout.`);
  }
  const remoteTags = listRemoteTags();
  for (const candidate of remoteTags.keys()) {
    const other = parseReleaseTag(candidate);
    if (
      other?.floatingTag === floatingTag &&
      compareVersions(other.version, version) > 0
    ) {
      logger.info(
        `${floatingTag} was not moved, because ${candidate} is newer than ${tag}.`,
      );
      return;
    }
  }
  const current = remoteTags.get(floatingTag) ?? "";
  if ((remoteTags.get(`${floatingTag}^{}`) ?? current) === commit) {
    logger.info(`${floatingTag} already points to ${tag}.`);
    return;
  }
  const ref = `refs/tags/${floatingTag}`;
  git(
    "push",
    `--force-with-lease=${ref}:${current}`,
    "origin",
    `${commit}:${ref}`,
  );
  logger.info(`${floatingTag} now points to ${tag}.`);
}

const commands: Record<string, (tag: string) => void> = {
  check,
  "move-floating-tag": moveFloatingTag,
};

try {
  const command = commands[process.argv[2] ?? ""];
  if (!command) {
    throw new Error(`Choose a command: ${Object.keys(commands).join(" or ")}.`);
  }
  command(process.env.GITHUB_REF_NAME ?? "");
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
