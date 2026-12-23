import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { addChangelogEntry, updateChangelog } from "../src/changelog.ts";

function entry(tag: string, notes = `Notes for ${tag}`): string {
  return `<!-- releaselog:${tag} -->\n## ${tag}\n\n${notes}\n<!-- /releaselog:${tag} -->`;
}

function add(content: string, tag: string, notes = `Notes for ${tag}`): string {
  return addChangelogEntry(content, tag, tag, notes);
}

test("adds the newest entry first, below the title", () => {
  const title = "# Changelog\n\nAll notable changes.";
  const first = add(`${title}\n`, "v1.0.0");
  assert.equal(first, `${title}\n\n${entry("v1.0.0")}\n`);
  const second = add(first, "v1.10.0");
  assert.equal(
    second,
    `${title}\n\n${entry("v1.10.0")}\n\n${entry("v1.0.0")}\n`,
  );
  assert.equal(
    add(second, "v1.9.0"),
    `${title}\n\n${entry("v1.10.0")}\n\n${entry("v1.9.0")}\n\n${entry("v1.0.0")}\n`,
  );
  assert.equal(
    add(second, "v0.9.0"),
    `${title}\n\n${entry("v1.10.0")}\n\n${entry("v1.0.0")}\n\n${entry("v0.9.0")}\n`,
  );
});

test("keeps entries that were written by hand", () => {
  assert.equal(
    add("Changelog\n=========\n\n## 0.1.0\n\nBy hand.\n", "v1.0.0"),
    `Changelog\n=========\n\n${entry("v1.0.0")}\n\n## 0.1.0\n\nBy hand.\n`,
  );
  assert.equal(
    add("## 0.1.0\n\nBy hand.\n", "v1.0.0"),
    `${entry("v1.0.0")}\n\n## 0.1.0\n\nBy hand.\n`,
  );
});

test("finds the title below other content", () => {
  for (const top of [
    "<!-- markdownlint-disable -->\n# Changelog",
    "---\nlayout: page\n---\n\nChangelog\n=========",
  ]) {
    assert.equal(
      add(`${top}\n\n## 0.1.0\n`, "v1.0.0"),
      `${top}\n\n${entry("v1.0.0")}\n\n## 0.1.0\n`,
    );
  }
  assert.equal(
    add("## 0.1.0\n\n# Not a title\n", "v1.0.0"),
    `${entry("v1.0.0")}\n\n## 0.1.0\n\n# Not a title\n`,
  );
});

test("replaces the entry when a tag is run again", () => {
  const content = add(add("# Changelog\n", "v1.0.0"), "v1.1.0");
  assert.equal(add(content, "v1.0.0"), content);
  assert.equal(
    add(content, "v1.0.0", "Costs $& more"),
    `# Changelog\n\n${entry("v1.1.0")}\n\n${entry("v1.0.0", "Costs $& more")}\n`,
  );
});

test("keeps the line endings of the file", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "releaselog-changelog-"));
  t.after(() => rmSync(directory, { recursive: true }));
  const file = join(directory, "CHANGELOG.md");
  writeFileSync(file, "# Changelog\r\n");
  updateChangelog(file, "v1.0.0", "v1.0.0", "Notes for v1.0.0");
  assert.equal(
    readFileSync(file, "utf8"),
    `# Changelog\n\n${entry("v1.0.0")}\n`.replaceAll("\n", "\r\n"),
  );
});
