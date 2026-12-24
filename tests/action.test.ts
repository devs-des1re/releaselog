import assert from "node:assert/strict";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  commitLink,
  createRepository,
  octocat,
  runAction,
} from "./repository.ts";

test("writes the default notes for a normal release", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: not in this release");
  repo.tag("v1.0.4");
  const other = repo.commit("perf: speed up tag lookup");
  const fix = repo.commit("fix: keep accented names intact");
  const feature = repo.commit("feat: add custom sections (#12)", octocat);
  const breaking = repo.commit("feat(config)!: rename the output key (#14)");
  repo.tag("v1.0.5");

  const result = runAction(repo.directory, {
    GITHUB_REF: "refs/tags/v1.0.5",
  });

  const notes = `## Changelog

### Breaking Changes

- feat(config)!: rename the output key ${commitLink(breaking)} ([#14](https://github.com/octo/app/pull/14))

### Features

- feat: add custom sections ${commitLink(feature)} ([#12](https://github.com/octo/app/pull/12))

### Bug Fixes

- fix: keep accented names intact ${commitLink(fix)}

### Other Changes

- perf: speed up tag lookup ${commitLink(other)}

### Authors

- @devs-des1re (3 commits)
- @octocat (1 commit)

**Full diff:** [v1.0.4...v1.0.5](https://github.com/octo/app/compare/v1.0.4...v1.0.5)`;
  assert.equal(result.stderr, "");
  assert.equal(result.status, 0);
  assert.equal(result.notes, notes);
  assert.equal(result.tag, "v1.0.5");
  assert.equal(result.previousTag, "v1.0.4");
  assert.ok(result.stdout.includes(notes));
});

test("includes all history in a first release", (t) => {
  const repo = createRepository(t);
  const first = repo.commit("Initial Commit");
  const second = repo.commit("feat: add login");
  repo.tag("v1.0.0");
  repo.commit("feat: later work");

  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" });

  assert.equal(
    result.notes,
    `## Changelog

### Features

- feat: add login ${commitLink(second)}

### Other Changes

- Initial Commit ${commitLink(first)}

### Authors

- @devs-des1re (2 commits)

**All commits:** [v1.0.0](https://github.com/octo/app/commits/v1.0.0)`,
  );
  assert.equal(result.previousTag, "");
});

test("gives the same notes when an older tag is run again", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.commit("fix: two");
  repo.tag("v1.0.1");
  const before = runAction(repo.directory, { INPUT_TAG: "v1.0.1" });

  repo.commit("feat: three");
  repo.tag("v1.1.0");
  repo.git(["branch", "v1.0.1"]);
  const after = runAction(repo.directory, { INPUT_TAG: "v1.0.1" });

  assert.equal(after.status, 0);
  assert.equal(after.previousTag, "v1.0.0");
  assert.equal(after.notes, before.notes);
});

test("ignores floating tags", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.commit("fix: two");
  repo.tag("v1");
  repo.tag("v1.0");
  repo.commit("fix: three");
  repo.tag("v1.0.1");

  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.1" });
  assert.equal(result.previousTag, "v1.0.0");
});

test("uses pre-releases only as the start of another pre-release", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.commit("feat: two");
  repo.tag("v1.1.0-beta.2");
  repo.commit("fix: three");
  repo.tag("v1.1.0-beta.10");
  repo.commit("fix: four");
  repo.tag("v1.1.0");

  const previous = (tag: string) =>
    runAction(repo.directory, { INPUT_TAG: tag }).previousTag;
  assert.equal(previous("v1.1.0-beta.2"), "v1.0.0");
  assert.equal(previous("v1.1.0-beta.10"), "v1.1.0-beta.2");
  assert.equal(previous("v1.1.0"), "v1.0.0");
});

test("only starts from tags in the history of the release", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.git(["switch", "--quiet", "--create", "next"]);
  repo.commit("feat: two");
  repo.tag("v1.5.0");
  repo.git(["switch", "--quiet", "main"]);
  repo.commit("feat!: three");
  repo.git(["tag", "--annotate", "--message=release", "v2.0.0"]);

  const result = runAction(repo.directory, { INPUT_TAG: "v2.0.0" });
  assert.equal(result.previousTag, "v1.0.0");
});

test("keeps non-ASCII text intact and shows plain names", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  const fix = repo.commit("fix(caf\u00e9): \u4fee\u590d na\u00efve \u{1f680}", {
    name: "Zo\u00eb \u0141uk",
    email: "zoe@example.com",
  });
  repo.tag("v1.0.1");

  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.1" });
  assert.equal(
    result.notes,
    `## Changelog

### Bug Fixes

- fix(caf\u00e9): \u4fee\u590d na\u00efve \u{1f680} ${commitLink(fix)}

### Authors

- Zo\u00eb \u0141uk (1 commit)

**Full diff:** [v1.0.0...v1.0.1](https://github.com/octo/app/compare/v1.0.0...v1.0.1)`,
  );
});

test("leaves out merge commits and says when nothing changed", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.git(["switch", "--quiet", "--create", "topic"]);
  repo.commit("feat: two");
  repo.tag("v1.0.0");
  repo.git(["switch", "--quiet", "main"]);
  repo.git(["merge", "--quiet", "--no-ff", "--no-edit", "topic"]);
  repo.tag("v1.0.1");

  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.1" });
  assert.equal(
    result.notes,
    `## Changelog

No changes in this release.

**Full diff:** [v1.0.0...v1.0.1](https://github.com/octo/app/compare/v1.0.0...v1.0.1)`,
  );
});

test("uses an explicit previous tag, even for a tag without a version", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  const two = repo.commit("feat: two");
  repo.tag("v1.1.0");
  const three = repo.commit("feat: three");
  repo.tag("nightly");

  const result = runAction(repo.directory, {
    INPUT_TAG: "nightly",
    "INPUT_PREVIOUS-TAG": "v1.0.0",
  });
  assert.equal(
    result.notes,
    `## Changelog

### Features

- feat: three ${commitLink(three)}
- feat: two ${commitLink(two)}

### Authors

- @devs-des1re (2 commits)

**Full diff:** [v1.0.0...nightly](https://github.com/octo/app/compare/v1.0.0...nightly)`,
  );
});

test("stops with a clear message when the range cannot be found", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1");
  repo.tag("v1.0.0");

  const errorFor = (env: Record<string, string>) => {
    const result = runAction(repo.directory, env);
    assert.equal(result.status, 1);
    assert.equal(result.notes, undefined);
    return result.error;
  };
  assert.equal(
    errorFor({ GITHUB_REF: "refs/heads/main" }),
    "No tag to release. Run the action on a tag push or set the tag input.",
  );
  assert.equal(
    errorFor({ INPUT_TAG: "v1.0.0~0" }),
    'The tag "v1.0.0~0" does not exist in this checkout.',
  );
  assert.equal(
    errorFor({ INPUT_TAG: "v1" }),
    'The tag "v1" is not a full version such as v1.2.3, so the previous tag cannot be found. Set the previous-tag input.',
  );
  assert.equal(
    errorFor({ INPUT_TAG: "v1.0.0", "INPUT_PREVIOUS-TAG": "v0.9.0" }),
    'The previous tag "v0.9.0" does not exist in this checkout.',
  );
});

test("refuses a shallow clone", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.commit("feat: two");
  repo.tag("v1.0.0");
  const clone = createRepository(t);
  clone.git([
    "fetch",
    "--quiet",
    "--depth=1",
    "--tags",
    pathToFileURL(repo.directory).href,
    "main",
  ]);

  const result = runAction(clone.directory, { INPUT_TAG: "v1.0.0" });
  assert.equal(result.status, 1);
  assert.equal(
    result.error,
    "The checkout is shallow, so the history is incomplete. Set fetch-depth: 0 on the actions/checkout step.",
  );
});

test("uses the server URL for links and noreply addresses", (t) => {
  const repo = createRepository(t);
  const sha = repo.commit("feat: one", {
    name: "Mona",
    email: "7+mona@users.noreply.git.example.com",
  });
  repo.tag("v1.0.0");

  const result = runAction(repo.directory, {
    INPUT_TAG: "v1.0.0",
    GITHUB_SERVER_URL: "https://git.example.com",
  });
  assert.equal(
    result.notes,
    `## Changelog

### Features

- feat: one ([${sha.slice(0, 7)}](https://git.example.com/octo/app/commit/${sha}))

### Authors

- @mona (1 commit)

**All commits:** [v1.0.0](https://git.example.com/octo/app/commits/v1.0.0)`,
  );
});

test("takes stable releases from main and pre-releases from dev", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.git(["switch", "--quiet", "--create", "dev"]);
  repo.commit("feat: two");
  repo.tag("v1.1.0-beta.1");
  repo.tag("v1.1.0");
  repo.git(["switch", "--quiet", "main"]);
  repo.commit("fix: three");
  repo.tag("v1.0.1");
  repo.tag("v1.0.2-beta.1");

  const run = (tag: string, env: Record<string, string> = {}) => {
    const { error, previousTag } = runAction(repo.directory, {
      INPUT_TAG: tag,
      "INPUT_DRY-RUN": "true",
      ...env,
    });
    return error ?? previousTag;
  };
  assert.equal(run("v1.1.0-beta.1"), "v1.0.0");
  assert.equal(run("v1.0.1"), "v1.0.0");
  assert.equal(
    run("v1.1.0"),
    'The tag "v1.1.0" is not on the branch "main". Stable releases must be on that branch. Push the branch before the tag, or set the main-branch input to another branch.',
  );
  assert.equal(
    run("v1.0.2-beta.1"),
    'The tag "v1.0.2-beta.1" is not on the branch "dev". Pre-releases must be on that branch. Push the branch before the tag, or set the dev-branch input to another branch.',
  );
  assert.equal(run("v1.1.0", { "INPUT_MAIN-BRANCH": "dev" }), "v1.0.0");
  assert.equal(run("v1.0.2-beta.1", { "INPUT_DEV-BRANCH": "main" }), "v1.0.1");
  assert.equal(
    run("v1.0.1", { "INPUT_MAIN-BRANCH": "stable" }),
    'The branch "stable" from the main-branch input does not exist in this checkout.',
  );
  assert.equal(
    run("v1.0.1", { "INPUT_DEV-BRANCH": "next" }),
    'The branch "next" from the dev-branch input does not exist in this checkout.',
  );
});

test("compares with the branch on the remote, not an old local copy", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.git(["switch", "--quiet", "--detach"]);
  repo.commit("feat: two");
  repo.tag("v1.1.0");
  repo.git(["update-ref", "refs/remotes/origin/main", "HEAD"]);

  const result = runAction(repo.directory, { INPUT_TAG: "v1.1.0" });
  assert.equal(result.error, undefined);
  assert.equal(result.previousTag, "v1.0.0");
});

test("reads signed commits when Git is set to show signatures", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  const signed = repo
    .git(["cat-file", "commit", "HEAD"])
    .replace(
      "\n\n",
      "\ngpgsig -----BEGIN SSH SIGNATURE-----\n AAAA\n -----END SSH SIGNATURE-----\n\n",
    );
  const sha = repo.git(
    ["hash-object", "-t", "commit", "-w", "--stdin"],
    undefined,
    `${signed}\n`,
  );
  repo.git(["reset", "--quiet", "--hard", sha]);
  repo.tag("v1.0.0");
  repo.git(["config", "log.showSignature", "true"]);

  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" });
  assert.equal(result.error, undefined);
  assert.match(result.notes ?? "", /- feat: one /);
});
