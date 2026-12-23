import { warn } from "./actions.ts";

export type Values = Record<string, string>;

const PLACEHOLDER = /\{([a-z][\w-]*(?::[^\s{}][^{}\n]*)?)\}/gi;

export const TEXT_PLACEHOLDERS = [
  "tag",
  "version",
  "previous_tag",
  "date",
  "owner",
  "repo",
  "repo_url",
  "compare_url",
];

function replacePlaceholders(line: string, values: Values): string {
  return line.replace(PLACEHOLDER, (written, name: string) =>
    Object.hasOwn(values, name) ? (values[name] ?? "") : written,
  );
}

export function fill(text: string, values: Values): string {
  const lines: string[] = [];
  let removing = false;
  let hadGap = false;
  for (const line of text.split("\n")) {
    const filled = replacePlaceholders(line, values);
    if (line.trim() && !filled.trim()) {
      removing = true;
      while (lines.at(-1)?.trim() === "") {
        lines.pop();
        hadGap = true;
      }
    } else if (removing && !line.trim()) {
      hadGap = true;
    } else {
      if (removing && hadGap && lines.length > 0) {
        lines.push("");
      }
      removing = false;
      hadGap = false;
      lines.push(filled);
    }
  }
  return lines.join("\n");
}

export function listPlaceholders(text: string): Set<string> {
  return new Set(
    Array.from(text.matchAll(PLACEHOLDER), ([, name = ""]) => name),
  );
}

function countEdits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [i, character] of [...a].entries()) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j += 1) {
      next.push(
        Math.min(
          (row[j + 1] ?? 0) + 1,
          (next[j] ?? 0) + 1,
          (row[j] ?? 0) + (character === b[j] ? 0 : 1),
        ),
      );
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

export function findClosest(
  name: string,
  options: string[],
): string | undefined {
  const normalise = (text: string) => text.toLowerCase().replaceAll("-", "_");
  const [closest] = options
    .map((option) => ({
      option,
      edits: countEdits(normalise(name), normalise(option)),
    }))
    .filter(({ edits }) => edits <= name.length * 0.4)
    .sort((a, b) => a.edits - b.edits);
  return closest?.option;
}

export function checkPlaceholders(
  text: string,
  where: string,
  allowed: string[],
): void {
  for (const name of listPlaceholders(text)) {
    if (allowed.includes(name)) {
      continue;
    }
    const closest = findClosest(name, allowed);
    const hint = closest
      ? `Did you mean {${closest}}?`
      : `Available here: ${allowed.map((option) => `{${option}}`).join(", ")}.`;
    warn(`Unknown placeholder {${name}} in ${where}, left as written. ${hint}`);
  }
}
