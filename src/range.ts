import {
  findBranchCommit,
  findTagCommit,
  isAncestor,
  isShallow,
  listTagsReachableFrom,
} from "./git.ts";

export interface Range {
  tag: string;
  commit: string;
  previousTag?: string;
  previousCommit?: string;
}

interface Branches {
  main: string;
  dev: string;
}

interface Version {
  core: string[];
  prerelease: string[];
}

const SEMVER =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-z-][\da-z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-z-][\da-z-]*))*))?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i;

export function parseVersion(tag: string): Version | undefined {
  const match = SEMVER.exec(tag);
  if (!match) {
    return undefined;
  }
  return {
    core: match.slice(1, 4),
    prerelease: match[4]?.split(".") ?? [],
  };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareIdentifiers(a: string, b: string): number {
  const aIsNumber = /^\d+$/.test(a);
  const bIsNumber = /^\d+$/.test(b);
  if (aIsNumber && bIsNumber) {
    return a.length - b.length || compareText(a, b);
  }
  if (aIsNumber !== bIsNumber) {
    return aIsNumber ? -1 : 1;
  }
  return compareText(a, b);
}

function compareLists(a: string[], b: string[]): number {
  for (const [index, value] of a.entries()) {
    const other = b[index];
    if (other === undefined) {
      return 1;
    }
    const order = compareIdentifiers(value, other);
    if (order !== 0) {
      return order;
    }
  }
  return a.length - b.length;
}

export function compareVersions(a: Version, b: Version): number {
  const order = compareLists(a.core, b.core);
  if (order !== 0) {
    return order;
  }
  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return b.prerelease.length - a.prerelease.length;
  }
  return compareLists(a.prerelease, b.prerelease);
}

function findPreviousTag(tag: string, commit: string): string | undefined {
  const current = parseVersion(tag);
  if (!current) {
    throw new Error(
      `The tag "${tag}" is not a full version such as v1.2.3, so the previous tag cannot be found. Set the previous-tag input.`,
    );
  }
  const isStable = current.prerelease.length === 0;
  let best: { tag: string; version: Version } | undefined;
  for (const candidate of listTagsReachableFrom(commit)) {
    const version = parseVersion(candidate);
    if (
      version &&
      (!isStable || version.prerelease.length === 0) &&
      compareVersions(version, current) < 0 &&
      (!best || compareVersions(version, best.version) > 0)
    ) {
      best = { tag: candidate, version };
    }
  }
  return best?.tag;
}

function checkBranch(tag: string, commit: string, branches: Branches): void {
  for (const [input, branch] of [
    ["main-branch", branches.main],
    ["dev-branch", branches.dev],
  ] as const) {
    if (branch && !findBranchCommit(branch)) {
      throw new Error(
        `The branch "${branch}" from the ${input} input does not exist in this checkout.`,
      );
    }
  }
  const version = parseVersion(tag);
  if (!version) {
    return;
  }
  const isStable = version.prerelease.length === 0;
  const [kind, input, requested, fallback] = isStable
    ? ["Stable releases", "main-branch", branches.main, "main"]
    : ["Pre-releases", "dev-branch", branches.dev, "dev"];
  const branch = requested || fallback;
  const head = findBranchCommit(branch);
  if (head && !isAncestor(commit, head)) {
    throw new Error(
      `The tag "${tag}" is not on the branch "${branch}". ${kind} must be on that branch. Push the branch before the tag, or set the ${input} input to another branch.`,
    );
  }
}

export function findRange(
  tag: string,
  requestedPreviousTag: string,
  branches: Branches,
): Range {
  if (isShallow()) {
    throw new Error(
      "The checkout is shallow, so the history is incomplete. Set fetch-depth: 0 on the actions/checkout step.",
    );
  }
  const commit = findTagCommit(tag);
  if (!commit) {
    throw new Error(`The tag "${tag}" does not exist in this checkout.`);
  }
  checkBranch(tag, commit, branches);
  const previousTag = requestedPreviousTag || findPreviousTag(tag, commit);
  if (!previousTag) {
    return { tag, commit };
  }
  const previousCommit = findTagCommit(previousTag);
  if (!previousCommit) {
    throw new Error(
      `The previous tag "${previousTag}" does not exist in this checkout.`,
    );
  }
  return { tag, commit, previousTag, previousCommit };
}
