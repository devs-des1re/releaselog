import { readFileSync, writeFileSync } from "node:fs";
import { logger } from "../lib/logger.ts";
import { fail, warn } from "../src/actions.ts";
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

interface PackageFile {
  version: string;
  packages?: Record<string, { version?: string }>;
}

const BOT = [
  "-c",
  "user.name=github-actions[bot]",
  "-c",
  "user.email=41898282+github-actions[bot]@users.noreply.github.com",
];

function checkOut(branch: string): void {
  const ref = `refs/remotes/origin/${branch}`;
  git("fetch", "--quiet", "origin", `+refs/heads/${branch}:${ref}`);
  git("checkout", "--quiet", "--detach", ref);
}

function readPackage(path: string): PackageFile {
  return JSON.parse(readFileSync(path, "utf8")) as PackageFile;
}

function writePackage(path: string, file: PackageFile): void {
  writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
}

function commitVersion(branch: string, tag: string): void {
  const { version } = requireReleaseTag(tag);
  checkOut(branch);
  const manifest = readPackage("package.json");
  const current = parseVersion(manifest.version);
  if (current && compareVersions(current, version) >= 0) {
    logger.info(
      `${branch} was not changed, because it is already at ${manifest.version}.`,
    );
    return;
  }
  const lock = readPackage("package-lock.json");
  manifest.version = lock.version = tag.slice(1);
  const root = lock.packages?.[""];
  if (root) {
    root.version = manifest.version;
  }
  writePackage("package.json", manifest);
  writePackage("package-lock.json", lock);
  git(
    ...BOT,
    "commit",
    "--quiet",
    `--message=chore: set version to ${manifest.version}`,
    "package.json",
    "package-lock.json",
  );
  git("push", "--quiet", "origin", `HEAD:refs/heads/${branch}`);
  logger.info(`${branch} is now at ${manifest.version}.`);
}

function mergeMainIntoDev(): void {
  const main = git("rev-parse", "HEAD").trim();
  checkOut("dev");
  try {
    git(...BOT, "merge", "--quiet", "-m", "chore: merge main into dev", main);
  } catch {
    git("merge", "--abort");
    warn("main could not be merged into dev. Merge it by hand.");
    return;
  }
  git("push", "--quiet", "origin", "HEAD:refs/heads/dev");
  logger.info("dev now contains main.");
}

function updateVersion(tag: string): void {
  if (requireReleaseTag(tag).version.prerelease.length > 0) {
    commitVersion("dev", tag);
    return;
  }
  commitVersion("main", tag);
  mergeMainIntoDev();
}

const commands: Record<string, (tag: string) => void> = {
  check,
  "move-floating-tag": moveFloatingTag,
  "update-version": updateVersion,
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
