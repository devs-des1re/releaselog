# CLAUDE.md

releaselog is a GitHub Action that turns the commits between two Git tags into clean release notes and publishes them as a GitHub Release. It is finished, published as `devs-des1re/releaselog` and used through `@v1`, so every change has to keep existing workflows and config files working.

This file explains how the project works and which rules must hold. The user documentation in `docs/src/content/docs` describes every input, key and placeholder, so it is not repeated here.

The global CLAUDE.md applies. Its frontend, backend, database and Docker sections do not, because the action has no UI or server. The docs site is the only part that uses Krate.

## Principles

1. The default notes are small and look good with no configuration. New ideas become options that are off by default.
2. Every part of the message can be customised. Small changes take one line, and there is no templating language: no conditions and no loops.
3. The same history and settings always give the same notes.
4. A release is dependable. Problems with optional data warn and fall back, and only real mistakes stop the run.
5. There are no AI features, dependencies or mentions in the docs. Do not add any unless the user asks.

Inputs control the run and `.releaselog.yml` controls the message. Keep inputs few, and discuss with the user before adding one.

## Code

| Path                  | Responsibility                                                                      |
| --------------------- | ----------------------------------------------------------------------------------- |
| `action.yml`          | Inputs, outputs and the entry point, `dist/index.cjs`                               |
| `src/index.ts`        | The run from start to end: inputs, range, commits, authors, notes, outputs, publish |
| `src/actions.ts`      | Runner protocol: inputs, outputs, summary, annotations                              |
| `src/git.ts`          | Every Git command                                                                   |
| `src/range.ts`        | Semver, the previous tag and the branch check                                       |
| `src/commits.ts`      | Conventional Commit parsing and `exclude`                                           |
| `src/config.ts`       | Defaults, reading and validating `.releaselog.yml`                                  |
| `src/placeholders.ts` | Filling and checking `{placeholders}`                                               |
| `src/notes.ts`        | Grouping commits into sections and rendering the title and notes                    |
| `src/markdown.ts`     | Escaping commit text and encoding links                                             |
| `src/contributors.ts` | Logins, author list and new contributors                                            |
| `src/github.ts`       | The API client, a thin wrapper around `fetch`                                       |
| `src/publish.ts`      | Creating or updating the release, and the length limit                              |
| `src/changelog.ts`    | Entries in `changelog-file`                                                         |
| `scripts/release.ts`  | Releases of this repository: tag check, floating tags, version commits              |
| `lib/logger.ts`       | The shared logger                                                                   |
| `dist/`               | The committed bundle, never edited by hand                                          |
| `docs/`               | The documentation site, a separate npm project                                      |

- It is a native JavaScript action on Node 24, not a composite action, so it never changes the Node version in the user's job.
- TypeScript runs directly in Node, so use only erasable syntax and `.ts` import extensions.
- `yaml` is the only runtime dependency. Add another only when it clearly beats a few lines of code.
- Split a file when it has a second clear responsibility, not in advance.

## Commands

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

All of these must pass before a commit. GitHub runs actions without a build step, so run `npm run build` after changing `src`, `lib` or a dependency and commit `dist/` with it. CI fails when the bundle does not match the source, and then runs the bundle once.

## Behaviour that must hold

### Tags and ranges

- An explicit `previous-tag` wins. Otherwise use the highest full semver tag that is lower than the current tag and an ancestor of it, which ignores floating tags such as `v1`.
- A stable tag considers only stable tags. A pre-release tag considers both.
- No earlier tag means a first release: all history, with a link to the commit list.
- A stable tag must be on `main-branch` and a pre-release tag on `dev-branch`. Skip the check when a default branch does not exist, and fail when a branch named in an input does not exist.
- The branch check never affects the notes, which depend only on tags, history and settings.
- Address tags as `refs/tags/<name>`, so a branch with the same name is not picked.
- Pass Git arguments as arrays, never as a shell string.
- Fail on a shallow clone and tell the user to set `fetch-depth: 0`.

### Commits

- Breaking means `!` before the colon, or a `BREAKING CHANGE:` or `BREAKING-CHANGE:` footer. Breaking commits are matched first and are kept even when their type is excluded.
- The Conventional Commit prefix is shown. List each change once.
- Escape Markdown in commit text. An `@name` in a commit message must not ping anyone.
- Non-ASCII names and messages survive intact.

### Message

- An empty block disappears along with the blank lines around it.
- Never add anything the template leaves out. Warn when it leaves out a section that has commits.
- Leave an unknown placeholder as written and warn, suggesting the closest match.
- Replace placeholders in a single pass, so a commit message cannot inject one. The user's own `intro`, `outro` and highlights are filled in before they are inserted.
- Report every config mistake at once, with the key and the accepted values. Unknown keys only warn.
- Writing out all the defaults gives the same notes as having no config.

### Contributors

- Find logins from noreply addresses first, then the GitHub commit API. Otherwise show the plain name.
- Merge several emails that belong to one login.
- Skip lookups that the message does not need.
- API errors and rate limits warn and fall back. They never stop a release.

### Publishing

- Running twice on one tag updates the release and never duplicates it. The lookup by tag does not return drafts, so those are found through the release list.
- Set outputs and write the summary and files before publishing, so a failed publish does not lose the notes.
- Cut notes over 125000 characters at a line break, link to the full diff and warn.
- `changelog-file` is newest first, below any top-level title. Running a tag again replaces its entry.
- Links use `GITHUB_SERVER_URL`, so GitHub Enterprise works.

## Testing

- Test Git behaviour against real temporary repositories, with the helpers in `tests/repository.ts`.
- Test GitHub calls with the fake server in `tests/fake-github.ts`. Tests never use the network.
- Compare complete rendered notes, not fragments.
- Every bug fix starts with a failing test.

## Documentation

- The README is a short overview. The details belong in `docs/`.
- When an input, output, config key, default or message changes, update `docs/`, and the README and `action.yml` where they mention it, in the same change.
- The site uses `@devs-des1re/docs` with its default theme and logo. Do not change its styling or logo.
- Pages are Markdown in `docs/src/content/docs`. Each needs a `title`, a `description` and an `order`, and starts with the title as a level 1 heading. A folder is a sidebar section, named by its `index.md`.
- Check a change with `npm run build` in `docs`.
- `.github/workflows/docs.yml` deploys it to `releaselog.devs-des1re.com` when `docs/` changes on `main`.

## Branches and versions

Work happens on `main`, and stable releases are tagged there. `dev` is used only for a pre-release that the user asks for: bring it up to date with `main`, then tag it there. Merge `dev` back into `main` with a merge commit or a fast-forward, never a squash. Keep the `dev` branch, because the release workflow merges `main` into it after a stable release.

- Patch: bug fixes. Minor: new features that change nothing for existing users, and noticeable changes to the default notes. Major: anything that could break a workflow or a config file.
- Exact tags such as `v1.0.5` never move and are never deleted.
- A stable release moves the major tag, such as `v1`. A pre-release `vX.Y.Z-alpha.N`, `beta` or `rc` moves only its own tag, such as `v1-alpha`.
- A floating tag moves only when the new version is the highest one it covers, so running an old release again cannot move users backwards.

## Workflows

`ci.yml` runs the checks on every branch push and pull request. `release.yml` runs when a version tag is pushed. It calls `ci.yml` first, then:

1. Checks the tag and that `RELEASELOG_PAT` is available.
2. Publishes the release with `uses: ./`, so the action releases itself.
3. Moves the floating tag.
4. Commits the version to `package.json` and `package-lock.json`, on `dev` for a pre-release and on `main` for a stable release, and then merges `main` into `dev` after a stable release.

- The version commit comes after the tag, so the tagged commit still holds the previous version. Nothing in the action reads it.
- `.releaselog.yml` in this repository excludes bots, which keeps the version commits out of the notes.
- `RELEASELOG_PAT` needs Contents and Workflows write access. The default `GITHUB_TOKEN` cannot move a tag to a commit that changes workflow files.
- Use `contents: read` by default and `contents: write` only in the release job.
- Pass workflow values to scripts through `env`, never `${{ }}` inside `run`.
- Do not add Dependabot or any other update bot. Update dependencies by hand.

## Making a release

Only when the user asks:

1. Rebuild the bundle and run all checks on `main`. For a pre-release, merge `main` into `dev` first and run them there. For a stable release that follows a pre-release, merge `dev` into `main` first.
2. Create the tag with `git tag <tag>`. Do not change `package.json`, because the workflow does that.
3. Push the branch and the new tag together.
4. Confirm that the workflow passed, the release is published, its floating tag points to the new version and `package.json` was updated. Then pull both branches. A pushed tag alone is not a release.
