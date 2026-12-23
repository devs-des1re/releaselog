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
  const { directory, write } = createRepository(t);
  write("package.json", '{ "version": "1.2.3" }');
  assert.deepEqual(
    run(directory, "check", "v1.2.3"),
    moved("v1.2.3 is ready to release."),
  );
});

test("refuses tags that cannot be released", (t) => {
  const { directory, write } = createRepository(t);
  write("package.json", '{ "version": "1.2.3" }');
  for (const tag of [
    "",
    "v1",
    "1.2.3",
    "v1.2.3-rc.1",
    "v1.2.3+build",
    "main",
  ]) {
    for (const command of ["check", "move-major-tag"]) {
      assert.deepEqual(run(directory, command, tag), {
        status: 1,
        message: `::error::The tag "${tag}" is not a plain version such as v1.2.3.`,
      });
    }
  }
  assert.deepEqual(run(directory, "check", "v1.2.4"), {
    status: 1,
    message:
      '::error::The tag "v1.2.4" does not match version 1.2.3 in package.json.',
  });
  assert.deepEqual(run(directory, "check", "v1.2.3", "false"), {
    status: 1,
    message:
      "::error::The RELEASELOG_PAT secret is missing. It needs Contents and Workflows write access to move the major tag.",
  });
});

test("creates the major tag, then moves it with each release", (t) => {
  const { directory, release, resolve, listTags } = createRemote(t);
  const first = release("v1.0.0");
  assert.deepEqual(
    run(directory, "move-major-tag", "v1.0.0"),
    moved("v1 now points to v1.0.0."),
  );
  assert.equal(resolve("v1"), first);

  release("v1.9.0");
  run(directory, "move-major-tag", "v1.9.0");
  const latest = release("v1.10.0");
  assert.deepEqual(
    run(directory, "move-major-tag", "v1.10.0"),
    moved("v1 now points to v1.10.0."),
  );
  assert.equal(resolve("v1"), latest);
  assert.equal(resolve("v1.0.0"), first);
  assert.deepEqual(listTags(), ["v1", "v1.0.0", "v1.10.0", "v1.9.0"]);

  assert.deepEqual(
    run(directory, "move-major-tag", "v1.10.0"),
    moved("v1 already points to v1.10.0."),
  );
});

test("does not move the major tag back to an older release", (t) => {
  const { directory, git, release, resolve } = createRemote(t);
  release("v1.0.4");
  const latest = release("v1.0.5");
  run(directory, "move-major-tag", "v1.0.5");
  git(["tag", "--delete", "v1.0.5"]);
  assert.deepEqual(
    run(directory, "move-major-tag", "v1.0.4"),
    moved("v1 was not moved, because v1.0.5 is newer than v1.0.4."),
  );
  assert.equal(resolve("v1"), latest);
});

test("keeps major versions apart", (t) => {
  const { directory, release, resolve } = createRemote(t);
  release("v1.0.0");
  run(directory, "move-major-tag", "v1.0.0");
  const second = release("v2.0.0");
  run(directory, "move-major-tag", "v2.0.0");
  const patch = release("v1.0.1");
  release("v10.0.0");
  release("v1.1.0-rc.1");
  assert.deepEqual(
    run(directory, "move-major-tag", "v1.0.1"),
    moved("v1 now points to v1.0.1."),
  );
  assert.equal(resolve("v1"), patch);
  assert.equal(resolve("v2"), second);
});

test("replaces an annotated major tag and ignores a branch of that name", (t) => {
  const { directory, git, release, resolve } = createRemote(t);
  const first = release("v1.0.0");
  git(["tag", "--annotate", "--message", "v1", "v1"]);
  git(["push", "--quiet", "origin", "refs/tags/v1", "main:refs/heads/v1"]);
  assert.deepEqual(
    run(directory, "move-major-tag", "v1.0.0"),
    moved("v1 already points to v1.0.0."),
  );
  const second = release("v1.0.1");
  assert.deepEqual(
    run(directory, "move-major-tag", "v1.0.1"),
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
  const { status, message } = run(directory, "move-major-tag", "v1.0.0");
  assert.equal(status, 1);
  assert.match(message, /^::error::git push .*refs\/tags\/v1 failed: /);
});
