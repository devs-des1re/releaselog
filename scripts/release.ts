import { readFileSync } from "node:fs";
import { logger } from "../lib/logger.ts";
import { fail } from "../src/actions.ts";
import { findTagCommit, git } from "../src/git.ts";
import { compareVersions, parseVersion } from "../src/range.ts";

function parseReleaseTag(tag: string) {
  const version = parseVersion(tag);
  return version && tag === `v${version.core.join(".")}` ? version : undefined;
}

function requireReleaseTag(tag: string) {
  const version = parseReleaseTag(tag);
  if (!version) {
    throw new Error(`The tag "${tag}" is not a plain version such as v1.2.3.`);
  }
  return version;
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
      "The RELEASELOG_PAT secret is missing. It needs Contents and Workflows write access to move the major tag.",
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

function moveMajorTag(tag: string): void {
  const version = requireReleaseTag(tag);
  const commit = findTagCommit(tag);
  if (!commit) {
    throw new Error(`The tag "${tag}" does not exist in this checkout.`);
  }
  const majorTag = `v${version.core[0]}`;
  const remoteTags = listRemoteTags();
  for (const candidate of remoteTags.keys()) {
    const other = parseReleaseTag(candidate);
    if (
      other &&
      other.core[0] === version.core[0] &&
      compareVersions(other, version) > 0
    ) {
      logger.info(
        `${majorTag} was not moved, because ${candidate} is newer than ${tag}.`,
      );
      return;
    }
  }
  const current = remoteTags.get(majorTag) ?? "";
  if ((remoteTags.get(`${majorTag}^{}`) ?? current) === commit) {
    logger.info(`${majorTag} already points to ${tag}.`);
    return;
  }
  const ref = `refs/tags/${majorTag}`;
  git(
    "push",
    `--force-with-lease=${ref}:${current}`,
    "origin",
    `${commit}:${ref}`,
  );
  logger.info(`${majorTag} now points to ${tag}.`);
}

const commands: Record<string, (tag: string) => void> = {
  check,
  "move-major-tag": moveMajorTag,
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
