import { readFileSync } from "node:fs";
import { parseDocument } from "yaml";
import { warn } from "./actions.ts";
import {
  checkPlaceholders,
  findClosest,
  listPlaceholders,
  TEXT_PLACEHOLDERS,
} from "./placeholders.ts";

const DEFAULT_PATH = ".releaselog.yml";

const DEFAULT_TEXTS = {
  title: "{tag}",
  intro: "",
  outro: "",
  highlights: ".github/releases/{tag}.md",
  template: `{intro}

## Changelog

{changes}

{contributors}

{diff}

{outro}`,
};

const DEFAULT_FORMATS = {
  section: "### {title}\n\n{items}",
  commit: "- {prefix}{description} ({sha}){pr}",
  contributors: "### Authors\n\n{items}",
  contributor: "- {author} ({commits})",
  new_contributors: "### New Contributors\n\n{items}",
  new_contributor: "- {author} made their first contribution",
  diff: "**Full diff:** [{previous_tag}...{tag}]({compare_url})",
  first_release_diff: "**All commits:** [{tag}]({compare_url})",
  empty: "No changes in this release.",
};

const DEFAULT_SECTIONS: [string, string[]][] = [
  ["Breaking Changes", ["breaking"]],
  ["Features", ["feat", "feature"]],
  ["Bug Fixes", ["fix", "bugfix", "hotfix"]],
  ["Other Changes", ["*"]],
];

const FORMAT_PLACEHOLDERS: Record<keyof typeof DEFAULT_FORMATS, string[]> = {
  section: ["title", "items"],
  commit: ["description", "prefix", "scope", "type", "sha", "pr", "author"],
  contributors: ["items"],
  contributor: ["author", "commits"],
  new_contributors: ["items"],
  new_contributor: ["author", "commits"],
  diff: [],
  first_release_diff: [],
  empty: [],
};

const BLOCKS = [
  "intro",
  "outro",
  "changes",
  "contributors",
  "new_contributors",
  "highlights",
  "diff",
];

type Texts = typeof DEFAULT_TEXTS;

export interface Config extends Texts {
  sections: Map<string, string[]>;
  exclude: { types: string[]; bots: boolean; merges: boolean };
  formats: typeof DEFAULT_FORMATS;
}

export function readOptionalFile(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8")
      .replace(/^\uFEFF/, "")
      .replaceAll("\r\n", "\n");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

function parseYaml(source: string, path: string): unknown {
  const document = parseDocument(source);
  const [error] = document.errors;
  if (error) {
    const hint =
      error.code === "BAD_ALIAS"
        ? 'Put quotes around the star: "*".'
        : "Put quotes around a value that starts with { or contains a colon.";
    throw new Error(
      `${path} is not valid YAML: ${error.message.trim()}\n${hint}`,
    );
  }
  return document.toJS({ mapAsMap: true });
}

export function parseConfig(source: string, path: string): Config {
  const problems: string[] = [];

  function readMap(value: unknown, key: string): Map<string, unknown> {
    if (value === undefined || value === null) {
      return new Map();
    }
    if (value instanceof Map) {
      return new Map(Array.from(value, ([name, item]) => [String(name), item]));
    }
    problems.push(`${key} must contain "name: value" lines.`);
    return new Map();
  }

  function warnAboutUnknownKeys(
    map: Map<string, unknown>,
    accepted: string[],
    prefix = "",
  ): void {
    for (const key of map.keys()) {
      if (!accepted.includes(key)) {
        const closest = findClosest(key, accepted);
        const hint = closest
          ? `Did you mean ${prefix}${closest}?`
          : `Accepted keys: ${accepted.join(", ")}.`;
        warn(`Unknown key ${prefix}${key} in ${path}, ignored. ${hint}`);
      }
    }
  }

  function readTexts<T extends Record<string, string>>(
    map: Map<string, unknown>,
    defaults: T,
    prefix = "",
  ): T {
    const texts: Record<string, string> = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const value = map.get(key) ?? undefined;
      if (typeof value === "string") {
        texts[key] = value.replace(/\n+$/, "");
      } else if (value !== undefined) {
        problems.push(
          `${prefix}${key} must be text. Put quotes around the value.`,
        );
      }
    }
    return texts as T;
  }

  function readTypes(value: unknown, key: string, special: string[]): string[] {
    const list = Array.isArray(value) ? value : [value];
    const isValid = (item: unknown) =>
      typeof item === "string" &&
      (special.includes(item) || /^[a-z][\w-]*$/i.test(item));
    if (list.length === 0 || !list.every(isValid)) {
      const options = [
        "a commit type such as feat",
        ...special.map((item) => (item === "*" ? '"*"' : item)),
      ].join(", ");
      problems.push(
        `${key} must be one of these or a list of them: ${options}.`,
      );
      return [];
    }
    return list.map((item) => String(item).toLowerCase());
  }

  function readBoolean(value: unknown, key: string, fallback: boolean) {
    if (value === undefined || value === null) {
      return fallback;
    }
    if (typeof value !== "boolean") {
      problems.push(`${key} must be true or false.`);
      return fallback;
    }
    return value;
  }

  const root = readMap(parseYaml(source, path), "The file");
  warnAboutUnknownKeys(root, [
    ...Object.keys(DEFAULT_TEXTS),
    "sections",
    "exclude",
    "formats",
  ]);
  const texts = readTexts(root, DEFAULT_TEXTS);

  const formatMap = readMap(root.get("formats"), "formats");
  warnAboutUnknownKeys(formatMap, Object.keys(DEFAULT_FORMATS), "formats.");
  const formats = readTexts(formatMap, DEFAULT_FORMATS, "formats.");

  const sectionMap = readMap(root.get("sections"), "sections");
  const sections = new Map(sectionMap.size > 0 ? [] : DEFAULT_SECTIONS);
  for (const [title, value] of sectionMap) {
    const key = `sections.${title}`;
    sections.set(title, readTypes(value, key, ["breaking", "*"]));
  }

  const excludeMap = readMap(root.get("exclude"), "exclude");
  warnAboutUnknownKeys(excludeMap, ["types", "bots", "merges"], "exclude.");
  const types = excludeMap.get("types") ?? [];
  const isEmptyList = Array.isArray(types) && types.length === 0;
  const exclude = {
    types: isEmptyList ? [] : readTypes(types, "exclude.types", []),
    bots: readBoolean(excludeMap.get("bots"), "exclude.bots", false),
    merges: readBoolean(excludeMap.get("merges"), "exclude.merges", true),
  };

  if (problems.length > 0) {
    throw new Error([`${path} has mistakes:`, ...problems].join("\n"));
  }

  const config = { ...texts, sections, exclude, formats };
  checkConfigPlaceholders(config);
  const used = listPlaceholders(config.template);
  for (const key of ["intro", "outro", "highlights"]) {
    if (root.get(key) && !used.has(key)) {
      warn(`${key} is set, but the template does not contain {${key}}.`);
    }
  }
  return config;
}

function checkConfigPlaceholders(config: Config): void {
  for (const key of ["title", "intro", "outro", "highlights"] as const) {
    checkPlaceholders(config[key], key, TEXT_PLACEHOLDERS);
  }
  checkPlaceholders(config.template, "template", [
    ...BLOCKS,
    ...Array.from(config.sections.keys(), (title) => `changes:${title}`),
    ...TEXT_PLACEHOLDERS,
  ]);
  for (const [key, own] of Object.entries(FORMAT_PLACEHOLDERS)) {
    const format = config.formats[key as keyof Config["formats"]];
    checkPlaceholders(format, `formats.${key}`, [...own, ...TEXT_PLACEHOLDERS]);
  }
}

export function loadConfig(input: string): Config {
  const path = input || DEFAULT_PATH;
  const source = readOptionalFile(path);
  if (source === undefined && path !== DEFAULT_PATH) {
    throw new Error(`The config file "${path}" does not exist.`);
  }
  return parseConfig(source ?? "", path);
}
