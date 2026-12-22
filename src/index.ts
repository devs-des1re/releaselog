import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";
import { logger } from "../lib/logger.ts";

function resolveTag(): string {
  const input = process.env.INPUT_TAG?.trim();
  if (input) {
    return input;
  }
  const ref = process.env.GITHUB_REF ?? "";
  if (ref.startsWith("refs/tags/")) {
    return ref.slice("refs/tags/".length);
  }
  throw new Error(
    "No tag to release. Run the action on a tag push or set the tag input.",
  );
}

function setOutput(name: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) {
    return;
  }
  const delimiter = randomUUID();
  appendFileSync(file, `${name}<<${delimiter}\n${value}\n${delimiter}\n`);
}

function fail(message: string): void {
  const escaped = message
    .replaceAll("%", "%25")
    .replaceAll("\r", "%0D")
    .replaceAll("\n", "%0A");
  process.stdout.write(`::error::${escaped}\n`);
  process.exitCode = 1;
}

try {
  const tag = resolveTag();
  logger.info(`Releasing ${tag}`);
  setOutput("tag", tag);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
