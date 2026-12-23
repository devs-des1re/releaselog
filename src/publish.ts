import { warn } from "./actions.ts";
import { GitHubError, type Client } from "./github.ts";

const MAX_BODY_LENGTH = 125_000;
const PAGE_SIZE = 100;

interface GitHubRelease {
  id: number;
  tag_name: string;
  draft: boolean;
  html_url: string;
}

export interface Publication {
  tag: string;
  title: string;
  body: string;
  draft: boolean;
  prerelease: boolean;
}

export function limitBody(notes: string, compareUrl: string): string {
  if (notes.length <= MAX_BODY_LENGTH) {
    return notes;
  }
  const ending = `\n\nThese notes were shortened. [See every change](${compareUrl}).`;
  const available = MAX_BODY_LENGTH - ending.length;
  const lineBreak = notes.lastIndexOf("\n", available);
  const kept = notes.slice(0, lineBreak > 0 ? lineBreak : available);
  warn(
    `The notes have ${notes.length} characters and GitHub allows ${MAX_BODY_LENGTH}, so the end was cut off.`,
  );
  return `${kept.toWellFormed().trimEnd()}${ending}`;
}

async function findRelease(
  client: Client,
  repository: string,
  tag: string,
): Promise<GitHubRelease | undefined> {
  const releases = `/repos/${repository}/releases`;
  try {
    return await client<GitHubRelease>(
      "GET",
      `${releases}/tags/${encodeURIComponent(tag)}`,
    );
  } catch (error) {
    if (!(error instanceof GitHubError && error.status === 404)) {
      throw error;
    }
  }
  for (let page = 1; ; page += 1) {
    const list = await client<GitHubRelease[]>(
      "GET",
      `${releases}?per_page=${PAGE_SIZE}&page=${page}`,
    );
    const release = list.find(({ tag_name }) => tag_name === tag);
    if (release || list.length < PAGE_SIZE) {
      return release;
    }
  }
}

export async function publishRelease(
  client: Client,
  repository: string,
  { tag, title, body, draft, prerelease }: Publication,
): Promise<string> {
  const releases = `/repos/${repository}/releases`;
  const content = { tag_name: tag, name: title, body, prerelease };
  try {
    const existing = await findRelease(client, repository, tag);
    const isNew = !existing || existing.draft;
    const values = isNew
      ? { ...content, draft, make_latest: "legacy" }
      : content;
    const release = existing
      ? await client<GitHubRelease>(
          "PATCH",
          `${releases}/${existing.id}`,
          values,
        )
      : await client<GitHubRelease>("POST", releases, values);
    return release.html_url;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const isDenied =
      error instanceof GitHubError && [401, 403, 404].includes(error.status);
    const hint = isDenied
      ? '\nCheck that the job has "permissions: contents: write" and that the token can write to this repository.'
      : "";
    throw new Error(`Could not publish the release. ${reason}${hint}`, {
      cause: error,
    });
  }
}
