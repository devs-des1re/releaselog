import { warn } from "./actions.ts";
import { listAuthorEmails } from "./git.ts";
import type { Client } from "./github.ts";

export interface Author {
  key: string;
  emailKey: string;
  name: string;
  login?: string;
}

export interface Contributor {
  keys: Set<string>;
  name: string;
  login?: string;
  commits: number;
}

function findLogin(email: string, serverUrl: string): string | undefined {
  const suffix = `@users.noreply.${new URL(serverUrl).hostname}`;
  if (!email.toLowerCase().endsWith(suffix)) {
    return undefined;
  }
  const local = email.slice(0, -suffix.length);
  return /^(?:\d+\+)?([a-z\d][\w-]*(?:\[bot\])?)$/i.exec(local)?.[1];
}

function getLoginKey(login: string): string {
  return `@${login.toLowerCase()}`;
}

export function identifyAuthor(
  name: string,
  email: string,
  serverUrl: string,
): Author {
  const login = findLogin(email, serverUrl);
  const key = login ? getLoginKey(login) : email.toLowerCase();
  return { key, emailKey: key, name, login };
}

function warnAboutLookup(what: string, error: unknown): void {
  const reason = error instanceof Error ? error.message : String(error);
  warn(`Could not look up ${what}. ${reason}`);
}

export async function resolveLogins<T extends { sha: string; author: Author }>(
  commits: T[],
  client: Client,
  repository: string,
): Promise<T[]> {
  const pending = new Map<string, string>();
  for (const { sha, author } of commits) {
    if (!author.login && !pending.has(author.key)) {
      pending.set(author.key, sha);
    }
  }

  const logins = new Map<string, string>();
  try {
    for (const [key, sha] of pending) {
      const [commit] = await client<{ author: { login?: string } | null }[]>(
        "GET",
        `/repos/${repository}/commits?sha=${sha}&per_page=1`,
      );
      if (commit?.author?.login) {
        logins.set(key, commit.author.login);
      }
    }
  } catch (error) {
    warnAboutLookup("every GitHub login, so some authors show as names", error);
  }

  return commits.map((commit) => {
    const login = logins.get(commit.author.key);
    return login
      ? {
          ...commit,
          author: { ...commit.author, key: getLoginKey(login), login },
        }
      : commit;
  });
}

export function listContributors(authors: Author[]): Contributor[] {
  const contributors = new Map<string, Contributor>();
  for (const { key, emailKey, name, login } of authors) {
    const known = contributors.get(key);
    if (known) {
      known.commits += 1;
      known.keys.add(emailKey);
    } else {
      const keys = new Set([key, emailKey]);
      contributors.set(key, { keys, name, login, commits: 1 });
    }
  }
  return [...contributors.values()].sort((a, b) => {
    const aName = (a.login ?? a.name).toLowerCase();
    const bName = (b.login ?? b.name).toLowerCase();
    return (
      b.commits - a.commits || (aName < bName ? -1 : aName > bName ? 1 : 0)
    );
  });
}

export async function findNewContributors(
  contributors: Contributor[],
  previousCommit: string,
  serverUrl: string,
  client: Client | undefined,
  repository: string,
): Promise<Contributor[]> {
  const earlier = new Set(
    listAuthorEmails(previousCommit).map(
      (email) => identifyAuthor("", email, serverUrl).key,
    ),
  );
  const candidates = contributors.filter(({ keys }) =>
    keys.isDisjointFrom(earlier),
  );
  if (!client) {
    return candidates;
  }

  const returning = new Set<Contributor>();
  try {
    for (const contributor of candidates) {
      if (!contributor.login) {
        continue;
      }
      const author = encodeURIComponent(contributor.login);
      const commits = await client<unknown[]>(
        "GET",
        `/repos/${repository}/commits?author=${author}&sha=${previousCommit}&per_page=1`,
      );
      if (commits.length > 0) {
        returning.add(contributor);
      }
    }
  } catch (error) {
    warnAboutLookup(
      "earlier commits, so new contributors are based on Git emails",
      error,
    );
  }
  return candidates.filter((contributor) => !returning.has(contributor));
}
