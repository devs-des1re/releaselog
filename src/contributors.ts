import type { RawCommit } from "./git.ts";

export interface Contributor {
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

export function listContributors(
  commits: RawCommit[],
  serverUrl: string,
): Contributor[] {
  const contributors = new Map<string, Contributor>();
  for (const { authorName, authorEmail } of commits) {
    const login = findLogin(authorEmail, serverUrl);
    const key = login ? `@${login.toLowerCase()}` : authorEmail.toLowerCase();
    const known = contributors.get(key);
    if (known) {
      known.commits += 1;
    } else {
      contributors.set(key, { name: authorName, login, commits: 1 });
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
