export interface Author {
  key: string;
  name: string;
  login?: string;
}

export interface Contributor extends Author {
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

export function identifyAuthor(
  name: string,
  email: string,
  serverUrl: string,
): Author {
  const login = findLogin(email, serverUrl);
  const key = login ? `@${login.toLowerCase()}` : email.toLowerCase();
  return { key, name, login };
}

export function listContributors(authors: Author[]): Contributor[] {
  const contributors = new Map<string, Contributor>();
  for (const author of authors) {
    const known = contributors.get(author.key);
    if (known) {
      known.commits += 1;
    } else {
      contributors.set(author.key, { ...author, commits: 1 });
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
