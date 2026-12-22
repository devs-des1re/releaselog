import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));

function runAction(env: Record<string, string>) {
  const directory = mkdtempSync(join(tmpdir(), "releaselog-"));
  const outputFile = join(directory, "output");
  writeFileSync(outputFile, "");
  try {
    const result = spawnSync(process.execPath, [entry], {
      encoding: "utf8",
      env: {
        ...process.env,
        INPUT_TAG: "",
        GITHUB_REF: "",
        GITHUB_OUTPUT: outputFile,
        ...env,
      },
    });
    const output = readFileSync(outputFile, "utf8");
    return {
      status: result.status,
      stdout: result.stdout,
      tag: /^tag<<(.+)\n([\s\S]*)\n\1\n$/.exec(output)?.[2],
    };
  } finally {
    rmSync(directory, { recursive: true });
  }
}

test("uses the tag that triggered the run", () => {
  const result = runAction({ GITHUB_REF: "refs/tags/v1.2.3" });
  assert.equal(result.status, 0);
  assert.equal(result.tag, "v1.2.3");
});

test("prefers the tag input over the triggering tag", () => {
  const result = runAction({
    INPUT_TAG: " v1.0.0 ",
    GITHUB_REF: "refs/tags/v1.2.3",
  });
  assert.equal(result.status, 0);
  assert.equal(result.tag, "v1.0.0");
});

test("fails on a branch push without a tag input", () => {
  const result = runAction({ GITHUB_REF: "refs/heads/main" });
  assert.equal(result.status, 1);
  assert.equal(result.tag, undefined);
  assert.equal(
    result.stdout,
    "::error::No tag to release. Run the action on a tag push or set the tag input.\n",
  );
});
