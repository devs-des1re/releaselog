export type Client = <T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: unknown,
) => Promise<T>;

export class GitHubError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(`GitHub answered with ${status}: ${message}`);
    this.status = status;
  }
}

function describeFailure(text: string): string {
  try {
    const { message, errors } = JSON.parse(text) as {
      message?: string;
      errors?: unknown[];
    };
    const details = errors?.length ? ` ${JSON.stringify(errors)}` : "";
    return `${message ?? "no message"}${details}`;
  } catch {
    return text.slice(0, 200) || "no message";
  }
}

export function createClient(apiUrl: string, token: string): Client {
  return async <T>(method: string, path: string, body?: unknown) => {
    const response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "releaselog",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new GitHubError(response.status, describeFailure(text));
    }
    return JSON.parse(text) as T;
  };
}
