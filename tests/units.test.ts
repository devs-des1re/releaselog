import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCommit } from "../src/commits.ts";
import { identifyAuthor, listContributors } from "../src/contributors.ts";
import { encodePath, escapeMarkdown } from "../src/markdown.ts";
import { compareVersions, parseVersion } from "../src/range.ts";

function parse(subject: string, body = "") {
  const commit = parseCommit({
    sha: "",
    authorName: "",
    authorEmail: "",
    subject,
    body,
  });
  const { type, scope, description, pullRequest, breaking } = commit;
  return [type, scope, description, pullRequest, breaking];
}

test("parses commit subjects", () => {
  const no = undefined;
  assert.deepEqual(parse("feat: add x"), ["feat", no, "add x", no, false]);
  assert.deepEqual(parse("Fix:typo"), ["fix", no, "typo", no, false]);
  assert.deepEqual(parse("feat(): add x"), ["feat", no, "add x", no, false]);
  assert.deepEqual(parse("api!: drop x"), ["api", no, "drop x", no, true]);
  assert.deepEqual(parse("deps(npm): bump x (#1) (#22)"), [
    "deps",
    "npm",
    "bump x (#1)",
    "22",
    false,
  ]);
  for (const subject of [
    "Windows: handle long paths",
    "https://example.com is down",
    "fix the (broken): parser",
    "(#12)",
  ]) {
    assert.deepEqual(parse(subject), [no, no, subject, no, false]);
  }
  assert.equal(parse("")[2], "No commit message");
});

test("keeps the conventional commit prefix", () => {
  const prefixOf = (subject: string, body = "") =>
    parseCommit({ sha: "", authorName: "", authorEmail: "", subject, body })
      .prefix;
  assert.equal(prefixOf("feat: add x"), "feat: ");
  assert.equal(prefixOf("Fix:typo"), "fix: ");
  assert.equal(prefixOf("feat(): add x"), "feat: ");
  assert.equal(prefixOf("feat( ui )!: drop x"), "feat(ui)!: ");
  assert.equal(prefixOf("fix: x", "BREAKING CHANGE: gone"), "fix: ");
  assert.equal(prefixOf("Initial Commit"), undefined);
  assert.equal(prefixOf("Windows: handle long paths"), undefined);
});

test("finds breaking change footers", () => {
  const isBreaking = (body: string) => parse("fix: x", body)[4];
  assert.equal(isBreaking("Details.\n\nBREAKING CHANGE: gone"), true);
  assert.equal(isBreaking("BREAKING-CHANGE: gone\nRefs: #1"), true);
  assert.equal(isBreaking("Not a BREAKING CHANGE: it is fine"), false);
  assert.equal(isBreaking("breaking change: no"), false);
});

test("orders versions by semver precedence", () => {
  const ordered = [
    "v0.9.0",
    "1.0.0-alpha",
    "v1.0.0-alpha.1",
    "v1.0.0-alpha.beta",
    "v1.0.0-beta.2",
    "v1.0.0-beta.11",
    "v1.0.0-rc.1",
    "v1.0.0+build.5",
    "v1.2.0",
    "v1.10.0",
    "v20261222100431000000.0.0",
  ].map((tag) => {
    const version = parseVersion(tag);
    assert.ok(version, tag);
    return version;
  });
  ordered.forEach((a, i) =>
    ordered.forEach((b, j) =>
      assert.equal(Math.sign(compareVersions(a, b)), Math.sign(i - j)),
    ),
  );
  for (const tag of ["v1", "v1.0", "v01.0.0", "v1.0.0-01", "x1.0.0"]) {
    assert.equal(parseVersion(tag), undefined, tag);
  }
});

test("escapes Markdown and mentions", () => {
  const cases: [string, string][] = [
    ["plain (text) & R&D! x_1", String.raw`plain (text) & R&D! x\_1`],
    ["*a* `c` ~d~ <f>", String.raw`\*a\* \`c\` \~d\~ \<f>`],
    ["costs $5", "costs $5"],
    ["math $x$", "math <span>$</span>x<span>$</span>"],
    ["[g](h) back\\slash", String.raw`\[g\](h) back\\slash`],
    ["&lt; &#35;", String.raw`\&lt; \&#35;`],
    ["by @octocat, @types/x", "by @&#8203;octocat, @&#8203;types/x"],
    ["mail me@example.com", "mail me@example.com"],
    [
      "see https://example.com/@me/a_b_c *x*",
      String.raw`see <https://example.com/@me/a_b_c> \*x\*`,
    ],
    [
      "https://en.wikipedia.org/wiki/A_(b)_c",
      "<https://en.wikipedia.org/wiki/A_(b)_c>",
    ],
    ["http://localhost:3000/a_b_c", "<http://localhost:3000/a_b_c>"],
    [
      "https://example.com/caf\u00e9_a*b_$x$",
      "<https://example.com/caf\u00e9_a*b_$x$>",
    ],
    ["(see https://example.com/a_(b)).", "(see <https://example.com/a_(b)>)."],
    ["*https://example.com/a_*", String.raw`\*<https://example.com/a>\_\*`],
    ["https://-.-/@octocat", "https://-.-/@&#8203;octocat"],
    ["https://@octocat", "https://@&#8203;octocat"],
    ["# heading", String.raw`\# heading`],
    ["#12 is fixed", "#12 is fixed"],
    ["- item", String.raw`\- item`],
    ["> quote", String.raw`\> quote`],
    ["1. item", String.raw`1\. item`],
    ["1.5 is out", "1.5 is out"],
  ];
  for (const [text, expected] of cases) {
    assert.equal(escapeMarkdown(text), expected);
  }
});

test("encodes tags for links", () => {
  assert.equal(encodePath("pkg/v1.0.0+a(b)"), "pkg/v1.0.0%2Ba%28b%29");
});

test("merges contributors and sorts them by commits, then name", () => {
  const authors = [
    ["Zed", "zed@example.com"],
    ["Old Name", "1+Octocat@users.noreply.github.com"],
    ["Octo", "octocat@users.noreply.github.com"],
    ["Amy", "amy@example.com"],
    ["Bot", "49699333+dependabot[bot]@users.noreply.github.com"],
    ["Amy B", "AMY@example.com"],
  ] as const;
  assert.deepEqual(
    listContributors(
      authors.map(([name, email]) =>
        identifyAuthor(name, email, "https://github.com"),
      ),
    ).map(({ name, login, commits }) => [login ?? name, commits]),
    [
      ["Amy", 2],
      ["Octocat", 2],
      ["dependabot[bot]", 1],
      ["Zed", 1],
    ],
  );
});
