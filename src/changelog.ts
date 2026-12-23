import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { encodePath, escapeMarkdown } from "./markdown.ts";
import { compareVersions, parseVersion } from "./range.ts";

const ENTRY = /<!-- releaselog:(\S+) -->\n[\s\S]*?\n<!-- \/releaselog:\1 -->/g;
const FIRST_HEADING = /^(?:#{1,2} .*|[^\n]+\n=+[ \t]*)(?:\n|$)/m;
const NEXT_HEADING = /^(?:#{1,2} |<!-- releaselog:)/m;

function isOlder(tag: string, than: string): boolean {
  const version = parseVersion(tag);
  const other = parseVersion(than);
  return !version || !other || compareVersions(version, other) < 0;
}

function findTop(content: string): number {
  const heading = FIRST_HEADING.exec(content);
  if (!heading || heading[0].startsWith("## ")) {
    return 0;
  }
  const end = heading.index + heading[0].length;
  const next = NEXT_HEADING.exec(content.slice(end));
  return next ? end + next.index : content.length;
}

export function addChangelogEntry(
  content: string,
  tag: string,
  title: string,
  notes: string,
): string {
  const name = encodePath(tag);
  const entry = `<!-- releaselog:${name} -->\n## ${escapeMarkdown(title || tag)}\n\n${notes}\n<!-- /releaselog:${name} -->`;

  const entries = Array.from(content.matchAll(ENTRY), (match) => ({
    name: match[1] ?? "",
    start: match.index,
    end: match.index + match[0].length,
  }));
  const current = entries.find((other) => other.name === name);
  if (current) {
    return content.slice(0, current.start) + entry + content.slice(current.end);
  }

  const next = entries.find((other) =>
    isOlder(decodeURIComponent(other.name), tag),
  );
  const position = next?.start ?? entries.at(-1)?.end ?? findTop(content);
  const parts = [content.slice(0, position), entry, content.slice(position)];
  return `${parts
    .map((part) => part.replace(/^\n+|\s+$/g, ""))
    .filter(Boolean)
    .join("\n\n")}\n`;
}

export function updateChangelog(
  path: string,
  tag: string,
  title: string,
  notes: string,
): void {
  let content = "";
  try {
    content = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
    mkdirSync(dirname(path), { recursive: true });
  }
  const usesCrlf = content.includes("\r\n");
  const updated = addChangelogEntry(
    content.replaceAll("\r\n", "\n"),
    tag,
    title,
    notes,
  );
  writeFileSync(path, usesCrlf ? updated.replaceAll("\n", "\r\n") : updated);
}
