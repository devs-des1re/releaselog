import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

export interface FakeRelease {
  id: number;
  tag_name: string;
  name: string;
  body: string;
  draft: boolean;
  prerelease: boolean;
  make_latest?: string;
  html_url: string;
}

export interface FakeGitHub {
  logins: Record<string, string>;
  releases: FakeRelease[];
  failures: { request: string; status: number; message: string }[];
  requests: string[];
}

const stateFile = process.env.FAKE_GITHUB_STATE ?? "";
const apiUrl = "https://api.example.com";

function reply(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

function listEmails(sha: string): string[] {
  const { stdout } = spawnSync("git", ["log", "--format=%ae", sha], {
    encoding: "utf8",
  });
  return stdout.split("\n").filter(Boolean);
}

function handle(
  state: FakeGitHub,
  method: string,
  url: URL,
  body: Partial<FakeRelease>,
): Response {
  const path = url.pathname.replace("/repos/octo/app/", "");
  const query = url.searchParams;
  const findLogin = (email: string) =>
    state.logins[email] ??
    /^(?:\d+\+)?(.+)@users\.noreply\.github\.com$/.exec(email)?.[1];

  if (method === "GET" && path === "commits") {
    const author = query.get("author");
    const commits = listEmails(query.get("sha") ?? "")
      .map(findLogin)
      .filter((login) => !author || login === author)
      .map((login) => ({ author: login ? { login } : null }));
    return reply(200, commits.slice(0, Number(query.get("per_page"))));
  }
  if (method === "GET" && path.startsWith("releases/tags/")) {
    const tag = decodeURIComponent(path.slice("releases/tags/".length));
    const release = state.releases.find(
      ({ tag_name, draft }) => tag_name === tag && !draft,
    );
    return release ? reply(200, release) : reply(404, { message: "Not Found" });
  }
  if (method === "GET" && path === "releases") {
    const size = Number(query.get("per_page"));
    const start = (Number(query.get("page")) - 1) * size;
    return reply(200, state.releases.slice(start, start + size));
  }
  if (method === "POST" && path === "releases") {
    const id = state.releases.length + 1;
    const release = {
      ...body,
      id,
      html_url: `https://github.com/octo/app/releases/${id}`,
    } as FakeRelease;
    state.releases.push(release);
    return reply(201, release);
  }
  const release = state.releases.find(({ id }) => path === `releases/${id}`);
  if (method === "PATCH" && release) {
    return reply(200, Object.assign(release, body));
  }
  return reply(404, { message: "Not Found" });
}

if (stateFile) {
  globalThis.fetch = (input, init) => {
    const state = JSON.parse(readFileSync(stateFile, "utf8")) as FakeGitHub;
    const url = new URL(input as string);
    const method = init?.method ?? "GET";
    const request = `${method} ${url.pathname}${url.search}`;
    const headers = new Headers(init?.headers);
    if (
      url.origin !== apiUrl ||
      headers.get("authorization") !== "Bearer secret-token"
    ) {
      throw new Error(`Unexpected request: ${input as string}`);
    }
    state.requests.push(request);
    const failure = state.failures.find((item) =>
      request.startsWith(item.request),
    );
    const body = JSON.parse(
      (init?.body as string | undefined) ?? "{}",
    ) as Partial<FakeRelease>;
    const response = failure
      ? reply(failure.status, { message: failure.message })
      : handle(state, method, url, body);
    writeFileSync(stateFile, JSON.stringify(state));
    return Promise.resolve(response);
  };
}
