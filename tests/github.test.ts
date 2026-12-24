import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { limitBody } from "../src/publish.ts";
import type { FakeRelease } from "./fake-github.ts";
import {
  commitLink,
  createGitHub,
  createRepository,
  octocat,
  runAction,
} from "./repository.ts";

const work = { name: "Arjun Patel", email: "arjun@work.example" };
const home = { name: "Arjun", email: "arjun@home.example" };
const releaseUrl = "https://github.com/octo/app/releases/1";

function createRelease(t: TestContext, tag = "v1.1.0") {
  const repo = createRepository(t);
  repo.commit("feat: old work");
  repo.tag("v1.0.0");
  const sha = repo.commit("fix: keep names");
  repo.tag(tag);
  const notes = `## Changelog

### Bug Fixes

- fix: keep names ${commitLink(sha)}

### Authors

- @devs-des1re (1 commit)

**Full diff:** [v1.0.0...${tag}](https://github.com/octo/app/compare/v1.0.0...${tag})`;
  return { ...repo, notes };
}

function listWrites(requests: string[]): string[] {
  return requests.filter((request) => !request.startsWith("GET "));
}

test("publishes a new release and previews it", (t) => {
  const repo = createRelease(t);
  const github = createGitHub();
  repo.write(".releaselog.yml", 'title: "App {version}"\n');
  const result = runAction(repo.directory, { INPUT_TAG: "v1.1.0" }, github);

  assert.equal(result.status, 0);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.releaseUrl, releaseUrl);
  assert.equal(result.summary, `# App 1.1.0\n\n${repo.notes}\n`);
  assert.deepEqual(github.releases, [
    {
      id: 1,
      tag_name: "v1.1.0",
      name: "App 1.1.0",
      body: repo.notes,
      draft: false,
      prerelease: false,
      make_latest: "legacy",
      html_url: releaseUrl,
    },
  ]);
});

test("updates the release when a tag is run twice", (t) => {
  const repo = createRelease(t);
  const github = createGitHub();
  runAction(repo.directory, { INPUT_TAG: "v1.1.0" }, github);
  repo.write(".releaselog.yml", "outro: Bye\n");
  const result = runAction(
    repo.directory,
    { INPUT_TAG: "v1.1.0", INPUT_DRAFT: "true" },
    github,
  );

  assert.equal(result.releaseUrl, releaseUrl);
  assert.equal(github.releases.length, 1);
  assert.equal(github.releases[0]?.body, `${repo.notes}\n\nBye`);
  assert.equal(github.releases[0]?.draft, false);
  assert.deepEqual(listWrites(github.requests), [
    "PATCH /repos/octo/app/releases/1",
  ]);
});

test("finds a draft among many releases and publishes it", (t) => {
  const repo = createRelease(t);
  const github = createGitHub({
    releases: Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      tag_name: `v0.0.${index}`,
      draft: false,
    })) as FakeRelease[],
  });
  const run = (draft: string) =>
    runAction(
      repo.directory,
      { INPUT_TAG: "v1.1.0", INPUT_DRAFT: draft },
      github,
    );

  run("true");
  assert.equal(github.releases[100]?.draft, true);
  run("true");
  assert.equal(github.releases.length, 101);
  assert.equal(github.releases[100]?.draft, true);
  run("false");
  assert.equal(github.releases.length, 101);
  assert.equal(github.releases[100]?.draft, false);
});

test("marks pre-releases from the tag or the input", (t) => {
  const repo = createRelease(t, "v1.1.0-beta.1");
  const isPrerelease = (tag: string, input: string) => {
    const github = createGitHub();
    const env = { INPUT_TAG: tag, INPUT_PRERELEASE: input };
    runAction(repo.directory, env, github);
    return github.releases[0]?.prerelease;
  };
  assert.equal(isPrerelease("v1.1.0-beta.1", "auto"), true);
  assert.equal(isPrerelease("v1.1.0-beta.1", "false"), false);
  assert.equal(isPrerelease("v1.0.0", "true"), true);
});

test("rejects unclear inputs before doing anything", (t) => {
  const repo = createRelease(t);
  const errorFor = (env: Record<string, string>) => {
    const github = createGitHub();
    const all = { INPUT_TAG: "v1.1.0", ...env };
    const result = runAction(repo.directory, all, github);
    assert.equal(result.status, 1);
    assert.deepEqual(github.requests, []);
    return result.error;
  };
  assert.equal(
    errorFor({ "INPUT_DRY-RUN": "yes" }),
    'The dry-run input is "yes". Accepted values: true, false.',
  );
  assert.equal(
    errorFor({ INPUT_PRERELEASE: "maybe" }),
    'The prerelease input is "maybe". Accepted values: auto, true, false.',
  );
});

test("a dry run writes everything and publishes nothing", (t) => {
  const repo = createRelease(t);
  const github = createGitHub();
  const result = runAction(
    repo.directory,
    {
      INPUT_TAG: "v1.1.0",
      "INPUT_DRY-RUN": "true",
      "INPUT_CHANGELOG-FILE": "docs/CHANGELOG.md",
    },
    github,
  );
  assert.equal(result.status, 0);
  assert.equal(result.notes, repo.notes);
  assert.equal(result.releaseUrl, undefined);
  assert.equal(result.summary, `# v1.1.0\n\n${repo.notes}\n`);
  assert.deepEqual(listWrites(github.requests), []);
  assert.equal(
    readFileSync(join(repo.directory, "docs/CHANGELOG.md"), "utf8"),
    `<!-- releaselog:v1.1.0 -->\n## v1.1.0\n\n${repo.notes}\n<!-- /releaselog:v1.1.0 -->\n`,
  );
});

test("keeps the notes when publishing fails", (t) => {
  const repo = createRelease(t);
  const github = createGitHub({
    failures: [
      {
        request: "POST /repos/octo/app/releases",
        status: 403,
        message: "Resource not accessible by integration",
      },
    ],
  });
  const env = { INPUT_TAG: "v1.1.0", "INPUT_CHANGELOG-FILE": "CHANGELOG.md" };
  const result = runAction(repo.directory, env, github);
  assert.equal(result.status, 1);
  assert.equal(
    result.error,
    `Could not publish the release. GitHub answered with 403: Resource not accessible by integration
Check that the job has "permissions: contents: write" and that the token can write to this repository.`,
  );
  assert.equal(result.notes, repo.notes);
  assert.equal(result.summary, `# v1.1.0\n\n${repo.notes}\n`);
  assert.match(
    readFileSync(join(repo.directory, "CHANGELOG.md"), "utf8"),
    /keep names/,
  );
});

test("does not create a release when the lookup fails", (t) => {
  const repo = createRelease(t);
  const github = createGitHub({
    failures: [
      {
        request: "GET /repos/octo/app/releases/tags/",
        status: 502,
        message: "Bad Gateway",
      },
    ],
  });
  const result = runAction(repo.directory, { INPUT_TAG: "v1.1.0" }, github);
  assert.equal(
    result.error,
    "Could not publish the release. GitHub answered with 502: Bad Gateway",
  );
  assert.deepEqual(listWrites(github.requests), []);
});

test("needs a token only for publishing", (t) => {
  const repo = createRelease(t);
  const env = { INPUT_TAG: "v1.1.0", INPUT_TOKEN: "" };
  const result = runAction(repo.directory, env);
  assert.equal(
    result.error,
    "The token input is empty, so nothing was published.",
  );
  assert.equal(result.notes, repo.notes);
  const dryRun = runAction(repo.directory, { ...env, "INPUT_DRY-RUN": "true" });
  assert.equal(dryRun.status, 0);
});

test("looks up logins and merges the emails of one person", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one", work);
  repo.commit("feat: two", home);
  repo.commit("feat: three", work);
  repo.commit("feat: four");
  repo.commit("feat: five", { name: "Zoe", email: "zoe@example.com" });
  repo.tag("v1.0.0");
  repo.write(".releaselog.yml", 'template: "{contributors}"\n');
  const github = createGitHub({
    logins: { [work.email]: "Devs-Des1re", [home.email]: "devs-des1re" },
  });
  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" }, github);
  assert.equal(
    result.notes,
    "### Authors\n\n- @devs-des1re (4 commits)\n- Zoe (1 commit)",
  );
  assert.equal(
    github.requests.filter((request) => request.includes("/commits?")).length,
    3,
  );
});

test("falls back to names when the lookup fails", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one", work);
  repo.commit("feat: two", { name: "Zoe", email: "zoe@example.com" });
  repo.tag("v1.0.0");
  repo.write(".releaselog.yml", 'template: "{changes}{contributors}"\n');
  const github = createGitHub({
    failures: [
      {
        request: "GET /repos/octo/app/commits",
        status: 403,
        message: "API rate limit exceeded",
      },
    ],
  });
  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" }, github);
  assert.equal(result.status, 0);
  assert.match(
    result.notes ?? "",
    /### Authors\n\n- Arjun Patel \(1 commit\)\n- Zoe \(1 commit\)$/,
  );
  assert.deepEqual(result.warnings, [
    "Could not look up every GitHub login, so some authors show as names. GitHub answered with 403: API rate limit exceeded",
  ]);
  assert.equal(github.releases.length, 1);
});

test("skips lookups that the notes do not need", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one", work);
  repo.tag("v1.0.0");
  repo.write(".releaselog.yml", 'template: "{changes}"\n');
  const github = createGitHub();
  runAction(repo.directory, { INPUT_TAG: "v1.0.0" }, github);
  assert.ok(github.requests.length > 0);
  assert.ok(!github.requests.some((request) => request.includes("/commits")));
});

test("recognises returning contributors under any email", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one", work);
  repo.tag("v1.0.0");
  repo.commit("feat: two", home);
  repo.commit("feat: three", octocat);
  repo.commit("feat: four", { name: "Zoe", email: "zoe@example.com" });
  repo.tag("v1.1.0");
  repo.write(".releaselog.yml", 'template: "{new_contributors}"\n');
  const logins = { [work.email]: "arjun", [home.email]: "arjun" };

  const env = { INPUT_TAG: "v1.1.0" };
  const result = runAction(repo.directory, env, createGitHub({ logins }));
  assert.equal(
    result.notes,
    `### New Contributors

- @octocat made their first contribution
- Zoe made their first contribution`,
  );

  const failing = createGitHub({
    logins,
    failures: [
      {
        request: "GET /repos/octo/app/commits?author=",
        status: 500,
        message: "Oops",
      },
    ],
  });
  const fallback = runAction(repo.directory, env, failing);
  assert.equal(fallback.status, 0);
  assert.match(fallback.notes ?? "", /@arjun[\s\S]*@octocat[\s\S]*Zoe/);
  assert.deepEqual(fallback.warnings, [
    "Could not look up earlier commits, so new contributors are based on Git emails. GitHub answered with 500: Oops",
    'The template leaves out "Features", which has 3 commits.',
  ]);
});

test("shortens notes that are too long for GitHub", (t) => {
  const repo = createRelease(t);
  const github = createGitHub();
  const line = `${"x".repeat(98)}\n`;
  repo.write(".github/releases/v1.1.0.md", line.repeat(1300));
  repo.write(".releaselog.yml", 'template: "{highlights}"\n');
  const env = { INPUT_TAG: "v1.1.0", "INPUT_CHANGELOG-FILE": "CHANGELOG.md" };
  const result = runAction(repo.directory, env, github);

  const ending =
    "\n\nThese notes were shortened. [See every change](https://github.com/octo/app/compare/v1.0.0...v1.1.0).";
  const body = github.releases[0]?.body ?? "";
  const lines = Math.floor((125_000 - ending.length + 1) / 99);
  assert.equal(body, line.repeat(lines).trimEnd() + ending);
  assert.ok(body.length <= 125_000);
  assert.equal(result.notes, body);
  assert.deepEqual(result.warnings, [
    'The template leaves out "Bug Fixes", which has 1 commit.',
    "The notes have 128699 characters and GitHub allows 125000, so the end was cut off.",
  ]);
  const changelog = readFileSync(join(repo.directory, "CHANGELOG.md"), "utf8");
  assert.ok(changelog.includes(line.repeat(1300)));
});

test("closes collapsed sections when the notes are shortened", () => {
  const item = "- change\n";
  const section = (count: number) =>
    `<details>\n<summary>Fixes</summary>\n\n${item.repeat(count)}\n</details>\n\n`;
  const ending =
    "\n\n</details>\n\nThese notes were shortened. [See every change](url).";
  const body = limitBody(
    `${section(1)}- \\<details>\n\n${section(20_000)}`,
    "url",
  );
  assert.ok(body.length <= 125_000);
  assert.ok(body.endsWith(`- change${ending}`));
  assert.equal(body.split("\n</details>").length, 3);
});
