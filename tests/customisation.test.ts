import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  commitLink,
  createRepository,
  octocat,
  runAction,
} from "./repository.ts";

const zoe = { name: "Zoe_L", email: "zoe@example.com" };
const bot = {
  name: "dependabot[bot]",
  email: "49699333+dependabot[bot]@users.noreply.github.com",
};
const compareUrl = "https://github.com/octo/app/compare/v1.0.0...v1.1.0";
const diff = `**Full diff:** [v1.0.0...v1.1.0](${compareUrl})`;

function createRelease(t: TestContext) {
  const repo = createRepository(t);
  repo.commit("feat: old work");
  repo.tag("v1.0.0");
  const links = {
    chore: commitLink(repo.commit("chore: tidy up", bot)),
    perf: commitLink(repo.commit("perf: speed up lookup")),
    fix: commitLink(repo.commit("hotfix: keep names", zoe)),
    feat: commitLink(repo.commit("feat(ui): add sections (#12)", octocat)),
    breaking: commitLink(repo.commit("feat!: rename key")),
  };
  repo.tag("v1.1.0");
  const run = (config: string, env: Record<string, string> = {}) => {
    repo.write(".releaselog.yml", config);
    const result = runAction(repo.directory, { INPUT_TAG: "v1.1.0", ...env });
    assert.equal(result.stderr, "");
    return result;
  };
  return { repo, links, run };
}

const changesOnly = 'template: "{changes}"\n';

test("adds a title, an intro and an outro", (t) => {
  const { links, run } = createRelease(t);
  const result = run(`title: "My App {version}"
intro: Install it with \`npm install my-app@{version}\`.
outro: Need help? Open an issue.
`);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.title, "My App 1.1.0");
  assert.equal(
    result.notes,
    `Install it with \`npm install my-app@1.1.0\`.

## Changelog

### Breaking Changes

- feat!: rename key ${links.breaking}

### Features

- feat(ui): add sections ${links.feat} ([#12](https://github.com/octo/app/pull/12))

### Bug Fixes

- hotfix: keep names ${links.fix}

### Other Changes

- perf: speed up lookup ${links.perf}
- chore: tidy up ${links.chore}

### Authors

- @devs-des1re (2 commits)
- @dependabot[bot] (1 commit)
- @octocat (1 commit)
- Zoe\\_L (1 commit)

${diff}

Need help? Open an issue.`,
  );
});

test("replaces the sections and leaves out excluded commits", (t) => {
  const { links, run } = createRelease(t);
  const result = run(`sections:
  Breaking Changes: breaking
  New Features: feat
  Speed: perf
  Bug Fixes: [fix, hotfix]
  Other Changes: "*"

exclude:
  types: [chore, ci]
  bots: true
  merges: true
`);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.title, "v1.1.0");
  assert.equal(
    result.notes,
    `## Changelog

### Breaking Changes

- feat!: rename key ${links.breaking}

### New Features

- feat(ui): add sections ${links.feat} ([#12](https://github.com/octo/app/pull/12))

### Speed

- perf: speed up lookup ${links.perf}

### Bug Fixes

- hotfix: keep names ${links.fix}

### Authors

- @devs-des1re (2 commits)
- @octocat (1 commit)
- Zoe\\_L (1 commit)

${diff}`,
  );
});

test("writing out the defaults changes nothing", (t) => {
  const { repo, run } = createRelease(t);
  const defaults = `title: "{tag}"
template: |
  {intro}

  ## Changelog

  {changes}

  {contributors}

  {diff}

  {outro}

formats:
  section: |
    ### {title}

    {items}
  commit: "- {prefix}{description} ({sha}){pr}"
  contributors: |
    ### Authors

    {items}
  contributor: "- {author} ({commits})"
  new_contributors: |
    ### New Contributors

    {items}
  new_contributor: "- {author} made their first contribution"
  diff: "**Full diff:** [{previous_tag}...{tag}]({compare_url})"
  first_release_diff: "**All commits:** [{tag}]({compare_url})"
  empty: No changes in this release.
`;
  repo.git(["tag", "v1.1.1"]);
  for (const tag of ["v1.0.0", "v1.1.0", "v1.1.1"]) {
    const without = run("", { INPUT_TAG: tag });
    const written = run(defaults, { INPUT_TAG: tag });
    assert.ok(without.notes);
    assert.equal(written.notes, without.notes);
    assert.equal(written.title, without.title);
    assert.deepEqual(written.warnings, []);
  }
});

test("fills every text placeholder", (t) => {
  const { run } = createRelease(t);
  const all =
    "{tag} {version} {previous_tag} {date} {owner} {repo} {repo_url} {compare_url}";
  const filled = `v1.1.0 1.1.0 v1.0.0 2026-01-01 octo app https://github.com/octo/app ${compareUrl}`;
  const result = run(`title: "{date} {version}"
intro: "intro ${all}"
outro: "outro ${all}"
template: |
  {intro}
  template ${all}
  {diff}
  {outro}
formats:
  diff: "diff ${all}"
exclude:
  types: [feat, hotfix, perf, chore]
sections:
  Features: feat
  Rest: "*"
`);
  assert.equal(result.title, "2026-01-01 1.1.0");
  assert.equal(
    result.notes,
    `intro ${filled}
template ${filled}
diff ${filled}
outro ${filled}`,
  );
  assert.deepEqual(result.warnings, [
    'The template leaves out "Features", which has 1 commit.',
  ]);
});

test("fills every commit and contributor placeholder", (t) => {
  const { repo, links, run } = createRelease(t);
  repo.write(".github/releases/v1.1.0.md", "Hello from {tag}.\r\n");
  const link = (text: string) => text.slice(1, -1);
  const result = run(`template: |
  {highlights}
  {changes}
  {contributors}
  {new_contributors}
formats:
  section: "{title} in {tag}:\\n{items}"
  commit: "* {prefix}[{type}] {scope}{description} {sha}{pr} by {author} in {version}"
  contributors: "Thanks for {tag}:\\n{items}"
  contributor: "* {author}, {commits}, {tag}"
  new_contributors: "New in {tag}:\\n{items}"
  new_contributor: "* {author}, {commits}, {tag}"
`);
  assert.deepEqual(result.warnings, []);
  assert.equal(
    result.notes,
    `Hello from v1.1.0.
Breaking Changes in v1.1.0:
* feat!: [feat] rename key ${link(links.breaking)} by @devs-des1re in 1.1.0

Features in v1.1.0:
* feat(ui): [feat] **ui:** add sections ${link(links.feat)} ([#12](https://github.com/octo/app/pull/12)) by @octocat in 1.1.0

Bug Fixes in v1.1.0:
* hotfix: [hotfix] keep names ${link(links.fix)} by Zoe\\_L in 1.1.0

Other Changes in v1.1.0:
* perf: [perf] speed up lookup ${link(links.perf)} by @devs-des1re in 1.1.0
* chore: [chore] tidy up ${link(links.chore)} by @dependabot[bot] in 1.1.0
Thanks for v1.1.0:
* @devs-des1re, 2 commits, v1.1.0
* @dependabot[bot], 1 commit, v1.1.0
* @octocat, 1 commit, v1.1.0
* Zoe\\_L, 1 commit, v1.1.0
New in v1.1.0:
* @dependabot[bot], 1 commit, v1.1.0
* @octocat, 1 commit, v1.1.0
* Zoe\\_L, 1 commit, v1.1.0`,
  );
});

test("places single sections and removes empty blocks", (t) => {
  const { links, run } = createRelease(t);
  const result = run(`sections:
  Docs: docs
  Bug Fixes: hotfix
  Rest: "*"
template: |
  # {tag}

  {highlights}

  {changes:Docs}

  {changes:Bug Fixes}
  {intro}
  Thanks!


  {changes:Rest}

  {outro}
exclude:
  types: [feat, perf, chore]
`);
  assert.deepEqual(result.warnings, []);
  assert.equal(
    result.notes,
    `# v1.1.0

### Bug Fixes

- hotfix: keep names ${links.fix}
Thanks!


### Rest

- feat!: rename key ${links.breaking}`,
  );
});

test("skips new contributors on a first release", (t) => {
  const { run } = createRelease(t);
  const result = run('template: "{tag}\\n\\n{new_contributors}"\n', {
    INPUT_TAG: "v1.0.0",
  });
  assert.equal(result.notes, "v1.0.0");
});

test("reads highlights from a custom path", (t) => {
  const { repo, run } = createRelease(t);
  repo.write("notes/1.1.0.md", "Big news: {verison}\n");
  const result = run(`highlights: notes/{version}.md
template: "{highlights}{changes}"
sections:
  All: "*"
exclude:
  types: [feat, hotfix, perf, chore]
formats:
  section: ""
`);
  assert.equal(result.notes, "Big news: {verison}No changes in this release.");
  assert.deepEqual(result.warnings, [
    "Unknown placeholder {verison} in notes/1.1.0.md, left as written. Did you mean {version}?",
  ]);
});

test("never fills placeholders that come from commits or names", (t) => {
  const repo = createRepository(t);
  const sha = repo.commit("feat({tag}): use {version} and $& {intro}", {
    name: "{date}",
    email: "x@example.com",
  });
  repo.tag("v1.0.0");
  repo.write(".releaselog.yml", "intro: Hello {diff}\n");
  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" });
  assert.equal(
    result.notes,
    `Hello {diff}

## Changelog

### Features

- feat({tag}): use {version} and $& {intro} ${commitLink(sha)}

### Authors

- {date} (1 commit)

**All commits:** [v1.0.0](https://github.com/octo/app/commits/v1.0.0)`,
  );
  assert.equal(result.warnings.length, 1);
});

test("shows merge commits when they are not excluded", (t) => {
  const repo = createRepository(t);
  repo.commit("feat: one");
  repo.tag("v1.0.0");
  repo.git(["switch", "--quiet", "--create", "topic"]);
  const fix = repo.commit("fix: two");
  repo.git(["switch", "--quiet", "main"]);
  repo.git(["merge", "--quiet", "--no-ff", "--message=Merge topic", "topic"]);
  const merge = repo.git(["rev-parse", "HEAD"]);
  repo.tag("v1.1.0");
  repo.write(".releaselog.yml", `${changesOnly}exclude: { merges: false }\n`);
  const result = runAction(repo.directory, { INPUT_TAG: "v1.1.0" });
  assert.equal(
    result.notes,
    `### Bug Fixes

- fix: two ${commitLink(fix)}

### Other Changes

- Merge topic ${commitLink(merge)}`,
  );
});

test("recognises commit types that only the config knows", (t) => {
  const repo = createRepository(t);
  const sha = repo.commit("Security: check tokens");
  repo.tag("v1.0.0");
  repo.write(".releaselog.yml", `${changesOnly}sections: { Safety: security }`);
  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" });
  assert.equal(
    result.notes,
    `### Safety\n\n- security: check tokens ${commitLink(sha)}`,
  );
});

test("always shows breaking changes of an excluded type", (t) => {
  const repo = createRepository(t);
  const sha = repo.commit("chore!: drop Node 22");
  repo.commit("chore: tidy up");
  repo.tag("v1.0.0");
  repo.write(".releaselog.yml", `${changesOnly}exclude: { types: chore }\n`);
  const result = runAction(repo.directory, { INPUT_TAG: "v1.0.0" });
  assert.equal(
    result.notes,
    `### Breaking Changes\n\n- chore!: drop Node 22 ${commitLink(sha)}`,
  );
});

test("warns about mistakes that do not stop the release", (t) => {
  const { run } = createRelease(t);
  const warningsFor = (config: string) => {
    const result = run(config);
    assert.equal(result.status, 0);
    return result.warnings;
  };

  assert.deepEqual(
    warningsFor(`tittle: Hello
footer: Bye
formats: { comit: x }
exclude: { bot: true }
`),
    [
      "Unknown key tittle in .releaselog.yml, ignored. Did you mean title?",
      "Unknown key footer in .releaselog.yml, ignored. Accepted keys: title, intro, outro, highlights, template, sections, exclude, formats.",
      "Unknown key formats.comit in .releaselog.yml, ignored. Did you mean formats.commit?",
      "Unknown key exclude.bot in .releaselog.yml, ignored. Did you mean exclude.bots?",
    ],
  );
  assert.deepEqual(
    warningsFor(`title: "{Version} \${{ github.sha }} {}"
formats: { empty: "{sha}", contributor: "{autor}" }
template: "{changes} {change:Features}"
`),
    [
      "Unknown placeholder {Version} in title, left as written. Did you mean {version}?",
      "Unknown placeholder {change:Features} in template, left as written. Did you mean {changes:Features}?",
      "Unknown placeholder {autor} in formats.contributor, left as written. Did you mean {author}?",
      "Unknown placeholder {sha} in formats.empty, left as written. Available here: {tag}, {version}, {previous_tag}, {date}, {owner}, {repo}, {repo_url}, {compare_url}.",
    ],
  );
  assert.deepEqual(
    warningsFor(`intro: Hello
template: "{changes:Features} {changes:Other Changes}"
`),
    [
      "intro is set, but the template does not contain {intro}.",
      'The template leaves out "Breaking Changes", which has 1 commit.',
      'The template leaves out "Bug Fixes", which has 1 commit.',
    ],
  );
  assert.deepEqual(warningsFor('template: "{changes:Features} {changes}"\n'), [
    'The template lists "Features" twice, through {changes} and {changes:Features}.',
  ]);
  assert.deepEqual(warningsFor("sections: { Features: feat }\n"), [
    '3 commits left out because no section lists the type: chore, hotfix, perf. Add a section with "*" for the rest, or list the types in exclude.types.',
  ]);
});

test("stops with every config problem at once", (t) => {
  const { run } = createRelease(t);
  const errorFor = (config: string, env?: Record<string, string>) => {
    const result = run(config, env);
    assert.equal(result.status, 1);
    assert.equal(result.notes, undefined);
    return result.error;
  };

  assert.equal(
    errorFor(`title: {tag}
intro: 5
sections:
  Features:
  Fixes: [fix, "bug fix"]
exclude:
  types: "*"
  bots: "yes"
formats: "- {description}"
`),
    `.releaselog.yml has mistakes:
title must be text. Put quotes around the value.
intro must be text. Put quotes around the value.
formats must contain "name: value" lines.
sections.Features must be one of these or a list of them: a commit type such as feat, breaking, "*".
sections.Fixes must be one of these or a list of them: a commit type such as feat, breaking, "*".
exclude.types must be one of these or a list of them: a commit type such as feat.
exclude.bots must be true or false.`,
  );
  assert.equal(
    errorFor("just text"),
    '.releaselog.yml has mistakes:\nThe file must contain "name: value" lines.',
  );
  assert.match(
    errorFor("sections:\n  Other: *\n") ?? "",
    /^\.releaselog\.yml is not valid YAML: [\s\S]*line 2[\s\S]*Put quotes around the star: "\*"\.$/,
  );
  assert.match(
    errorFor("title: {tag} released\n") ?? "",
    /^\.releaselog\.yml is not valid YAML: [\s\S]*line 1[\s\S]*starts with \{/,
  );
  assert.equal(
    errorFor("", { INPUT_CONFIG: "missing.yml" }),
    'The config file "missing.yml" does not exist.',
  );
});

test("reads the config from the config input", (t) => {
  const { repo, run } = createRelease(t);
  repo.write("config/notes.yml", '\uFEFFtitle: "Custom {tag}"\r\n');
  const result = run("title: Default", { INPUT_CONFIG: "config/notes.yml" });
  assert.equal(result.title, "Custom v1.1.0");
});
