import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { createRepository, environment } from "./repository.ts";

const script = fileURLToPath(new URL("../scripts/release.ts", import.meta.url));

function run(
  directory: string,
  command: string,
  tag: string,
  hasToken = "true",
) {
  const { status, stdout } = spawnSync(process.execPath, [script, command], {
    cwd: directory,
    encoding: "utf8",
    env: {
      ...environment,
      NODE_ENV: "production",
      GITHUB_REF_NAME: tag,
      HAS_RELEASELOG_PAT: hasToken,
    },
  });
  return { status, message: stdout.trim().replace(/^\S+Z INFO {2}/, "") };
}

function createRemote(t: TestContext) {
  const remote = createRepository(t);
  const local = createRepository(t);
  local.git(["remote", "add", "origin", remote.directory]);
  return {
    ...local,
    remote,
    release: (tag: string): string => {
      const commit = local.commit(`chore: release ${tag}`);
      local.git(["tag", "--annotate", "--message", tag, tag]);
      local.git(["push", "--quiet", "origin", `refs/tags/${tag}`]);
      return commit;
    },
    resolve: (tag: string) =>
      remote.git(["rev-parse", `refs/tags/${tag}^{commit}`]),
    listTags: () => remote.git(["tag", "--list"]).split("\n"),
  };
}

function moved(message: string) {
  return { status: 0, message };
}

test("accepts a tag that is ready to release", (t) => {
  const { directory } = createRepository(t);
  assert.deepEqual(
    run(directory, "check", "v1.2.3"),
    moved("v1.2.3 is ready to release."),
  );
  for (const channel of ["alpha", "beta", "rc"]) {
    const tag = `v1.2.3-${channel}.1`;
    assert.deepEqual(
      run(directory, "check", tag),
      moved(`${tag} is ready to release.`),
    );
  }
});

test("refuses tags that cannot be released", (t) => {
  const { directory } = createRepository(t);
  for (const tag of [
    "",
    "v1",
    "1.2.3",
    "v1-alpha",
    "v1.2.3-alpha",
    "v1.2.3-Alpha.1",
    "v1.2.3-alpha.01",
    "v1.2.3-alpha.1.2",
    "v1.2.3-next.1",
    "v1.2.3+build",
    "main",
  ]) {
    for (const command of ["check", "move-floating-tag", "update-version"]) {
      assert.deepEqual(run(directory, command, tag), {
        status: 1,
        message: `::error::The tag "${tag}" is not a version such as v1.2.3 or v1.2.3-alpha.1. Accepted pre-releases: alpha, beta, rc.`,
      });
    }
  }
  assert.deepEqual(run(directory, "check", "v1.2.3", "false"), {
    status: 1,
    message:
      "::error::The RELEASELOG_PAT secret is missing. It needs Contents and Workflows write access to move the floating tag.",
  });
});

test("creates the major tag, then moves it with each release", (t) => {
  const { directory, release, resolve, listTags } = createRemote(t);
  const first = release("v1.0.0");
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.0.0"),
    moved("v1 now points to v1.0.0."),
  );
  assert.equal(resolve("v1"), first);

  release("v1.9.0");
  run(directory, "move-floating-tag", "v1.9.0");
  const latest = release("v1.10.0");
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.10.0"),
    moved("v1 now points to v1.10.0."),
  );
  assert.equal(resolve("v1"), latest);
  assert.equal(resolve("v1.0.0"), first);
  assert.deepEqual(listTags(), ["v1", "v1.0.0", "v1.10.0", "v1.9.0"]);

  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.10.0"),
    moved("v1 already points to v1.10.0."),
  );
});

test("does not move the major tag back to an older release", (t) => {
  const { directory, git, release, resolve } = createRemote(t);
  release("v1.0.4");
  const latest = release("v1.0.5");
  run(directory, "move-floating-tag", "v1.0.5");
  git(["tag", "--delete", "v1.0.5"]);
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.0.4"),
    moved("v1 was not moved, because v1.0.5 is newer than v1.0.4."),
  );
  assert.equal(resolve("v1"), latest);
});

test("keeps major versions apart", (t) => {
  const { directory, release, resolve } = createRemote(t);
  release("v1.0.0");
  run(directory, "move-floating-tag", "v1.0.0");
  const second = release("v2.0.0");
  run(directory, "move-floating-tag", "v2.0.0");
  const patch = release("v1.0.1");
  release("v10.0.0");
  release("v1.1.0-rc.1");
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.0.1"),
    moved("v1 now points to v1.0.1."),
  );
  assert.equal(resolve("v1"), patch);
  assert.equal(resolve("v2"), second);
});

test("gives alpha, beta and rc their own floating tags", (t) => {
  const { directory, release, resolve, listTags } = createRemote(t);
  const releaseAndMove = (tag: string, floatingTag: string) => {
    const commit = release(tag);
    assert.deepEqual(
      run(directory, "move-floating-tag", tag),
      moved(`${floatingTag} now points to ${tag}.`),
    );
    assert.equal(resolve(floatingTag), commit);
    return commit;
  };
  releaseAndMove("v1.0.0-alpha.2", "v1-alpha");
  releaseAndMove("v1.0.0-alpha.10", "v1-alpha");
  releaseAndMove("v1.0.0-beta.1", "v1-beta");
  const candidate = releaseAndMove("v1.0.0-rc.1", "v1-rc");
  assert.ok(!listTags().includes("v1"));

  const stable = releaseAndMove("v1.0.0", "v1");
  const beta = releaseAndMove("v1.1.0-beta.1", "v1-beta");
  const alpha = releaseAndMove("v1.1.0-alpha.1", "v1-alpha");
  releaseAndMove("v2.0.0-alpha.1", "v2-alpha");
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.0.0-alpha.10"),
    moved(
      "v1-alpha was not moved, because v1.1.0-alpha.1 is newer than v1.0.0-alpha.10.",
    ),
  );
  assert.equal(resolve("v1"), stable);
  assert.equal(resolve("v1-alpha"), alpha);
  assert.equal(resolve("v1-beta"), beta);
  assert.equal(resolve("v1-rc"), candidate);
});

test("replaces an annotated major tag and ignores a branch of that name", (t) => {
  const { directory, git, release, resolve } = createRemote(t);
  const first = release("v1.0.0");
  git(["tag", "--annotate", "--message", "v1", "v1"]);
  git(["push", "--quiet", "origin", "refs/tags/v1", "main:refs/heads/v1"]);
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.0.0"),
    moved("v1 already points to v1.0.0."),
  );
  const second = release("v1.0.1");
  assert.deepEqual(
    run(directory, "move-floating-tag", "v1.0.1"),
    moved("v1 now points to v1.0.1."),
  );
  assert.equal(resolve("v1"), second);
  assert.equal(
    git(["ls-remote", "origin", "refs/heads/v1"]).split("\t")[0],
    first,
  );
});

test("fails when the major tag cannot be pushed", (t) => {
  const { directory, remote, release } = createRemote(t);
  release("v1.0.0");
  remote.git(["config", "receive.hideRefs", "refs/tags/v1"]);
  const { status, message } = run(directory, "move-floating-tag", "v1.0.0");
  assert.equal(status, 1);
  assert.match(message, /^::error::git push .*refs\/tags\/v1 failed: /);
});

function createBranches(t: TestContext) {
  const { directory, git, commit, write, remote } = createRemote(t);
  const save = (version: string) => {
    const manifest = { name: "app", version, files: ["dist"] };
    const lock = { name: "app", version, packages: { "": { version } } };
    write("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
    write("package-lock.json", `${JSON.stringify(lock, null, 2)}\n`);
    git(["add", "."]);
    commit(`chore: start at ${version}`);
  };
  save("0.0.0");
  git(["branch", "dev"]);
  remote.git(["symbolic-ref", "HEAD", "refs/heads/unused"]);
  git(["push", "--quiet", "origin", "main", "dev"]);
  return {
    directory,
    git,
    commit,
    save,
    log: (branch: string) =>
      remote.git(["log", "--format=%an: %s", branch]).split("\n"),
    versions: (branch: string) =>
      ["package.json", "package-lock.json"].flatMap((path) =>
        Array.from(
          remote
            .git(["show", `${branch}:${path}`])
            .matchAll(/"version": "(.*)"/g),
          ([, version]) => version,
        ),
      ),
  };
}

function update(directory: string, tag: string) {
  const { status, message } = run(directory, "update-version", tag);
  return {
    status,
    lines: message
      .split("\n")
      .map((line) => line.replace(/^\S+Z INFO {2}/, "")),
  };
}

test("saves a pre-release version on dev only", (t) => {
  const { directory, versions, log } = createBranches(t);
  assert.deepEqual(update(directory, "v1.0.0-beta.2"), {
    status: 0,
    lines: ["dev is now at 1.0.0-beta.2."],
  });
  assert.deepEqual(versions("dev"), Array(3).fill("1.0.0-beta.2"));
  assert.deepEqual(versions("main"), Array(3).fill("0.0.0"));
  assert.deepEqual(log("dev"), [
    "github-actions[bot]: chore: set version to 1.0.0-beta.2",
    "Arjun Patel: chore: start at 0.0.0",
  ]);
  assert.deepEqual(update(directory, "v1.0.0-beta.1"), {
    status: 0,
    lines: ["dev was not changed, because it is already at 1.0.0-beta.2."],
  });
});

test("saves a stable version on main and brings dev up to date", (t) => {
  const { directory, git, versions, log } = createBranches(t);
  update(directory, "v1.0.0-beta.1");
  git(["fetch", "--quiet", "origin"]);
  git(["switch", "--quiet", "main"]);
  git(["merge", "--quiet", "--no-ff", "-m", "Merge dev", "origin/dev"]);
  git(["push", "--quiet", "origin", "main"]);

  const expected = {
    status: 0,
    lines: ["main is now at 1.0.0.", "dev now contains main."],
  };
  assert.deepEqual(update(directory, "v1.0.0"), expected);
  assert.deepEqual(versions("main"), Array(3).fill("1.0.0"));
  assert.deepEqual(versions("dev"), Array(3).fill("1.0.0"));
  assert.deepEqual(log("dev"), log("main"));
  assert.deepEqual(update(directory, "v1.0.0"), {
    status: 0,
    lines: [
      "main was not changed, because it is already at 1.0.0.",
      "dev now contains main.",
    ],
  });
});

test("keeps new work on dev when a stable version is saved", (t) => {
  const { directory, git, commit, versions, log } = createBranches(t);
  git(["switch", "--quiet", "dev"]);
  commit("feat: next");
  git(["push", "--quiet", "origin", "dev"]);
  update(directory, "v1.0.0");
  assert.deepEqual(versions("dev"), Array(3).fill("1.0.0"));
  assert.ok(log("dev").includes("Arjun Patel: feat: next"));
  assert.ok(!log("main").includes("Arjun Patel: feat: next"));
});

test("leaves dev alone when main cannot be merged into it", (t) => {
  const { directory, versions } = createBranches(t);
  update(directory, "v1.1.0-alpha.1");
  assert.deepEqual(update(directory, "v1.0.1"), {
    status: 0,
    lines: [
      "main is now at 1.0.1.",
      "::warning::main could not be merged into dev. Merge it by hand.",
    ],
  });
  assert.deepEqual(versions("dev"), Array(3).fill("1.1.0-alpha.1"));
});
