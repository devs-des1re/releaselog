import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));

const arjun = {
  name: "Arjun Patel",
  email: "1234+devs-des1re@users.noreply.github.com",
};
export const octocat = {
  name: "The Octocat",
  email: "octocat@users.noreply.github.com",
};

const environment = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

export function createRepository(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), "releaselog-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  let clock = Date.UTC(2026, 0, 1) / 1000;

  function git(args: string[], author = arjun, input = ""): string {
    clock += 60;
    const result = spawnSync("git", args, {
      cwd: directory,
      encoding: "utf8",
      input,
      env: {
        ...environment,
        GIT_AUTHOR_NAME: author.name,
        GIT_AUTHOR_EMAIL: author.email,
        GIT_AUTHOR_DATE: `${clock} +0000`,
        GIT_COMMITTER_NAME: author.name,
        GIT_COMMITTER_EMAIL: author.email,
        GIT_COMMITTER_DATE: `${clock} +0000`,
      },
    });
    if (result.status !== 0) {
      throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
    }
    return result.stdout.trim();
  }

  git(["init", "--quiet", "--initial-branch=main"]);

  return {
    directory,
    git,
    commit(message: string, author = arjun): string {
      git(["commit", "--quiet", "--allow-empty", "--file=-"], author, message);
      return git(["rev-parse", "HEAD"]);
    },
    tag(name: string): void {
      git(["tag", name]);
    },
    write(path: string, content: string): void {
      const file = join(directory, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    },
  };
}

export function runAction(directory: string, env: Record<string, string>) {
  const files = mkdtempSync(join(tmpdir(), "releaselog-output-"));
  const outputFile = join(files, "output");
  writeFileSync(outputFile, "");
  try {
    const { status, stdout, stderr } = spawnSync(process.execPath, [entry], {
      cwd: directory,
      encoding: "utf8",
      env: {
        ...environment,
        INPUT_TAG: "",
        "INPUT_PREVIOUS-TAG": "",
        INPUT_CONFIG: "",
        GITHUB_REF: "",
        GITHUB_REPOSITORY: "octo/app",
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_OUTPUT: outputFile,
        ...env,
      },
    });
    const outputs = Object.fromEntries(
      Array.from(
        readFileSync(outputFile, "utf8").matchAll(
          /^(.+)<<(.+)\n([\s\S]*?)\n\2\n/gm,
        ),
        ([, name, , value]) => [name, value],
      ),
    ) as Record<string, string | undefined>;
    return {
      status,
      stdout,
      stderr,
      error: /^::error::(.*)$/m.exec(stdout)?.[1]?.replaceAll("%0A", "\n"),
      warnings: Array.from(
        stdout.matchAll(/^::warning::(.*)$/gm),
        ([, message]) => message,
      ),
      title: /^Title: (.*)$/m.exec(stdout)?.[1],
      notes: outputs.notes,
      tag: outputs.tag,
      previousTag: outputs["previous-tag"],
    };
  } finally {
    rmSync(files, { recursive: true });
  }
}

export function commitLink(sha: string): string {
  return `([${sha.slice(0, 7)}](https://github.com/octo/app/commit/${sha}))`;
}
