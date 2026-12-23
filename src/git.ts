import { spawnSync } from "node:child_process";

export interface RawCommit {
  sha: string;
  authorName: string;
  authorEmail: string;
  subject: string;
  body: string;
}

function run(args: string[]) {
  const result = spawnSync("git", ["-c", "log.showSignature=false", ...args], {
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  if (result.error) {
    throw new Error(`Could not run git: ${result.error.message}`);
  }
  return result;
}

export function git(...args: string[]): string {
  const { status, stdout, stderr } = run(args);
  if (status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${stderr.trim()}`);
  }
  return stdout;
}

export function isShallow(): boolean {
  return git("rev-parse", "--is-shallow-repository").trim() === "true";
}

export function findTagCommit(tag: string): string | undefined {
  const ref = `refs/tags/${tag}`;
  if (run(["show-ref", "--verify", "--quiet", ref]).status !== 0) {
    return undefined;
  }
  return git("rev-parse", "--verify", `${ref}^{commit}`).trim();
}

export function findBranchCommit(branch: string): string | undefined {
  return [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]
    .filter((ref) => run(["show-ref", "--verify", "--quiet", ref]).status === 0)
    .map((ref) => git("rev-parse", "--verify", ref).trim())[0];
}

export function isAncestor(ancestor: string, commit: string): boolean {
  const args = ["merge-base", "--is-ancestor", ancestor, commit];
  const { status, stderr } = run(args);
  if (status !== 0 && status !== 1) {
    throw new Error(`git ${args.join(" ")} failed: ${stderr.trim()}`);
  }
  return status === 0;
}

export function listTagsReachableFrom(commit: string): string[] {
  return git(
    "for-each-ref",
    `--merged=${commit}`,
    "--format=%(refname)",
    "refs/tags",
  )
    .split("\n")
    .filter(Boolean)
    .map((ref) => ref.slice("refs/tags/".length));
}

export function getCommitDate(commit: string): string {
  const seconds = Number(git("log", "-1", "--format=%ct", commit, "--"));
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

export function listAuthorEmails(commit: string): string[] {
  return git("log", "--format=%ae", commit, "--").split("\n").filter(Boolean);
}

export function listCommits(
  from: string | undefined,
  to: string,
  includeMerges: boolean,
): RawCommit[] {
  const fields = git(
    "-c",
    "i18n.logOutputEncoding=UTF-8",
    "log",
    "-z",
    ...(includeMerges ? [] : ["--no-merges"]),
    "--format=%H%x00%an%x00%ae%x00%s%x00%b",
    from ? `${from}..${to}` : to,
    "--",
  ).split("\0");

  const commits: RawCommit[] = [];
  for (let index = 0; index + 5 <= fields.length; index += 5) {
    const [sha, authorName, authorEmail, subject, body] = fields.slice(
      index,
      index + 5,
    ) as [string, string, string, string, string];
    commits.push({ sha, authorName, authorEmail, subject, body });
  }
  return commits;
}
