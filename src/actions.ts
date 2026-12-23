import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";

export function getInput(name: string): string {
  return process.env[`INPUT_${name.toUpperCase()}`]?.trim() ?? "";
}

export function getBooleanInput(name: string, others: string[] = []): boolean {
  const value = getInput(name).toLowerCase() || "false";
  if (value !== "true" && value !== "false") {
    const accepted = [...others, "true", "false"].join(", ");
    throw new Error(
      `The ${name} input is "${value}". Accepted values: ${accepted}.`,
    );
  }
  return value === "true";
}

export function setOutput(name: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) {
    return;
  }
  const delimiter = randomUUID();
  appendFileSync(file, `${name}<<${delimiter}\n${value}\n${delimiter}\n`);
}

export function writeSummary(text: string): void {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) {
    appendFileSync(file, text);
  }
}

export function printVerbatim(text: string): void {
  const token = randomUUID();
  process.stdout.write(`::stop-commands::${token}\n${text}\n::${token}::\n`);
}

function annotate(level: "warning" | "error", message: string): void {
  const escaped = message
    .replaceAll("%", "%25")
    .replaceAll("\r", "%0D")
    .replaceAll("\n", "%0A");
  process.stdout.write(`::${level}::${escaped}\n`);
}

export function warn(message: string): void {
  annotate("warning", message);
}

export function fail(message: string): void {
  annotate("error", message);
  process.exitCode = 1;
}
