# CLAUDE.md

Build brief for releaselog, a GitHub Action that turns the commits between two Git tags into clean, well organised release notes and publishes them as a GitHub Release.

This is a fresh start in a new repository. The first release is `v1.0.0`. The old repository is being deleted, so there is no compatibility to keep and no migration guide to write. The old code is in `C:\dev\releaselog-old`: use it to understand behaviour and edge cases, not as a base to copy.

The global CLAUDE.md applies. Its Krate, frontend, backend, database and Docker sections do not, because this is an action with no UI or server.

## Goals

1. The default notes are super simple and look good with no configuration.
2. Every part of the message can be customised. Small changes take one line, and there is no templating language to learn.
3. The same history and settings always give the same notes.
4. Releases are dependable. Users can follow `@v1` or pin an exact version.

There are no AI features: no AI inputs, dependencies, prompts or mentions in the docs. Do not add any unless the user asks.

## Your decisions

The file layout, module boundaries, libraries, bundler and test setup are deliberately not specified. Decide them as the code takes shape:

- Start with the fewest files that read well. Split a file when it has a second clear responsibility, not in advance.
- Add a dependency only when it clearly beats a few lines of code.
- Do not create empty folders, placeholder files or abstractions for features that do not exist yet.

These points are fixed:

- It runs as a native JavaScript action on Node 24, not a composite action, so it never changes the Node version in the user's job.
- The bundled output is committed, because GitHub runs actions without a build step.
- Git commands receive arguments as arrays, never as a shell string.

## The release notes

### Default output

Super simple, in the style of Krate's changelog. This is everything a user gets without a config file:

```md
## Changelog

### Breaking Changes

- feat(config)!: rename the output key ([abc1234](commit-url)) ([#14](pr-url))

### Features

- feat: add custom sections ([def5678](commit-url)) ([#12](pr-url))

### Bug Fixes

- fix: keep accented names intact ([9ab0123](commit-url))

### Other Changes

- perf: speed up tag lookup ([4cd5678](commit-url))

### Authors

- @devs-des1re (4 commits)
- @octocat (1 commit)

**Full diff:** [v1.0.4...v1.0.5](compare-url)
```

- Leave out empty sections, including their heading. Most releases will not show Breaking Changes.
- Keep the Conventional Commit prefix, such as `feat:`, `fix(ui):` or `feat!:`. A commit without one shows only its text.
- List each change once.
- With no changes, print the `empty` text and keep the diff link.
- Keep the default this small. New ideas become options that are off by default.

### Customisation

Everything about the message lives in an optional `.releaselog.yml`. Every key is optional and changes only what it names. There are three levels, and the README teaches them in this order.

**1. Add text**

```yaml
title: "My App {version}"
intro: Install it with `npm install my-app@{version}`.
outro: Need help? Open an issue.
```

`intro` goes above the notes and `outro` below them. The default title is `{tag}`, and both texts are empty by default.

**2. Change the sections**

```yaml
sections:
  Breaking Changes: breaking
  New Features: feat
  Speed: perf
  Bug Fixes: [fix, hotfix]
  Other Changes: "*"

exclude:
  types: [chore, ci]
  bots: true
  merges: true
```

- The order written is the order shown. Setting `sections` replaces the whole default list.
- `breaking` is always matched first, then each commit goes in the first section that lists its type. `"*"` catches the rest.
- By default, Features takes `feat` and `feature`, Bug Fixes takes `fix`, `bugfix` and `hotfix`, merge commits are excluded, and nothing else is.

**3. Redesign the message**

`template` controls the layout and `formats` controls how each piece looks. These are the defaults:

```yaml
template: |
  {intro}

  ## Changelog

  {changes}

  {contributors}

  {diff}

  {outro}

formats:
  section: |
    ### {title}

    {items}
  commit: "- {prefix}{description} ({sha}){pr}"
  contributors: |
    ### Authors

    {items}
  contributor: "- {author} ({commits})"
  new_contributors: |
    ### New Contributors

    {items}
  new_contributor: "- {author} made their first contribution"
  diff: "**Full diff:** [{previous_tag}...{tag}]({compare_url})"
  first_release_diff: "**All commits:** [{tag}]({compare_url})"
  empty: No changes in this release.
```

Blocks for `template`:

| Block                 | Inserts                                                          |
| --------------------- | ---------------------------------------------------------------- |
| `{intro}`, `{outro}`  | The texts from level 1                                           |
| `{changes}`           | Every section, in order                                          |
| `{changes:Bug Fixes}` | One section by its title                                         |
| `{contributors}`      | Everyone with a commit in the release                            |
| `{new_contributors}`  | First-time contributors, not in the default template             |
| `{highlights}`        | Hand-written notes for this release, not in the default template |
| `{diff}`              | The comparison link                                              |

`{highlights}` reads `.github/releases/{tag}.md`, or the path set in `highlights`. A missing file is normal and not a warning.

Placeholders for text:

- Anywhere: `{tag}`, `{version}` (no leading `v`), `{previous_tag}`, `{date}`, `{owner}`, `{repo}`, `{repo_url}`, `{compare_url}`.
- In `commit`: `{description}`, `{prefix}`, `{scope}`, `{type}`, `{sha}`, `{pr}`, `{author}`. `{sha}` and `{pr}` are links. `{prefix}` is the type, scope and `!` together, and `{scope}` is the scope alone in bold. `{prefix}`, `{scope}` and `{pr}` include their own spacing, so they vanish cleanly.
- In `contributor` and `new_contributor`: `{author}`, `{commits}`. `{commits}` is written out as `1 commit` or `4 commits`.

Rules:

- An empty block disappears along with the blank lines around it. Text that should disappear with a block belongs in that block's format.
- Never add anything the template leaves out. If it leaves out a section that has commits, warn and name the section.
- Leave an unknown placeholder as written and warn, suggesting the closest match. This keeps code samples intact.
- Replace placeholders in a single pass. Inserted text is never scanned again, so a commit message cannot inject a placeholder. The one exception is the user's own `intro`, `outro` and highlights file, whose text placeholders are filled in before they are inserted.
- Validate the config and report the key, the problem and the accepted values. Warn about unknown keys.
- There are no conditions or loops. Do not add a templating language.

### Preview

Every run, including a dry run, writes the finished title and notes to the workflow's summary page, so a message can be adjusted without publishing.

### What was taken from Krate

Krate (https://github.com/kratejs/krate, `.github/workflows/release.yml`) was reviewed in December 2026. The default layout follows its changelog: a few plain sections, an author list and a short diff link. Its install commands, package lists and product name in the title are covered by `intro` and `title`.

Do not copy its method: a shell script inside the workflow with a hardcoded package list, and GitHub's generated notes appended under its own changelog. That can list changes twice, and the two halves can cover different ranges.

## Action interface

Keep inputs few. Inputs control the run, and `.releaselog.yml` controls the message. Discuss with the user before adding an input.

| Input            | Default                    | Purpose                                      |
| ---------------- | -------------------------- | -------------------------------------------- |
| `token`          | `${{ github.token }}`      | Token with `contents: write`                 |
| `tag`            | tag that triggered the run | Tag to release                               |
| `previous-tag`   | auto                       | Start of the range                           |
| `main-branch`    | `main`, if it exists       | Branch that stable releases must be on       |
| `dev-branch`     | `dev`, if it exists        | Branch that pre-releases must be on          |
| `config`         | `.releaselog.yml`          | Config file path                             |
| `draft`          | `false`                    | Publish as a draft                           |
| `prerelease`     | `auto`                     | `auto` follows the tag, or `true` or `false` |
| `dry-run`        | `false`                    | Generate everything without publishing       |
| `changelog-file` | empty                      | Also add the notes to this file              |

Outputs: `notes`, `tag`, `previous-tag`, `release-url`.

With these defaults, a tag push needs only this step after a full checkout:

```yaml
- uses: devs-des1re/releaselog@v1
```

## Behaviour that must hold

### Tags

- An explicit `previous-tag` wins. Fail clearly if it does not exist.
- Otherwise use the highest full semver tag that is lower than the current tag and an ancestor of it. This ignores floating tags such as `v1`.
- For a stable tag, consider only stable tags. For a pre-release tag, consider both. This applies to this repository and to projects using the action.
- No earlier tag means a first release: include all history and link to the commit list.
- A stable tag must be on `main-branch` and a pre-release tag on `dev-branch`. Fail before publishing if it is not. Skip the check when a default branch does not exist, and fail when a branch named in an input does not exist. The notes themselves depend only on tags and history.
- Address tags as `refs/tags/<name>` so a branch with the same name is not picked.
- Fail on a shallow clone and tell the user to set `fetch-depth: 0`.

### Commits

- Breaking means `!` before the colon, or a `BREAKING CHANGE:` or `BREAKING-CHANGE:` footer.
- Turn a trailing `(#123)` into the PR link.
- Escape Markdown in commit text. An `@name` in a commit message must not ping anyone.
- Non-ASCII names and messages must survive intact.

### Contributors

- Find logins from noreply addresses first, then the GitHub commit API. Otherwise show the plain name.
- Merge several emails that belong to one login.
- Someone is new when they have no commits before the previous tag, under any of their known emails. Skip this section on a first release, and skip the lookup when the template does not use it.
- API errors and rate limits warn and fall back. They never stop a release.

### Publishing

- Running twice on one tag updates the release and never duplicates it. The lookup by tag does not return drafts, so find those through the release list.
- Set outputs and write files before publishing, so a failed publish does not lose the notes.
- Release bodies are limited to 125000 characters. Cut at a line break, link to the full diff and warn.
- `changelog-file` is newest first, below any top-level title. Re-running a tag replaces its entry.
- Links use `GITHUB_SERVER_URL`, so GitHub Enterprise works.

## Repository files

Create these in M0, following the open source section of the global CLAUDE.md:

- `README.md`, `CONTRIBUTING.md`, `SECURITY.md` and `LICENSE`.
- `.github/pull_request_template.md`: a summary, the type of change, how it was tested, and a short checklist.
- `.github/ISSUE_TEMPLATE/`: forms for bug reports, feature requests and questions, plus `config.yml`. The bug form asks for the action version, the workflow step, the config file and the relevant log output.
- Prettier for formatting and ESLint for code problems, with no overlapping rules. Provide `format`, `format:check` and `lint` scripts. Both ignore the bundled output.
- `.gitattributes` that keeps LF line endings, so the bundle check gives the same result on Windows and in CI.

Do not add Dependabot or any other dependency update bot. Update dependencies by hand when needed.

## Milestones

Work in order. Each milestone ends with typecheck, lint, format check, tests and build passing. Tick it off in the same commit. If the user asks for one milestone, stop when it is done.

- [x] **M0 Foundation.** Project setup, everything under "Repository files", and CI. Done when CI's steps pass locally and the commit is `Initial Commit`.
- [x] **M1 Notes from Git.** Find the range, read the commits and print the default notes. Done when a dry run is correct in real temporary repositories covering a first release, a normal release, re-running an older tag, a floating `v1` tag, a pre-release and non-ASCII text.
- [x] **M2 Customisation.** The whole `.releaselog.yml`. Done when all three levels work, writing out the default `template` and `formats` gives the same notes as having no config, every placeholder is tested, and mistakes give helpful messages.
- [x] **M3 GitHub.** Contributors, new contributors, publishing, the summary preview and the changelog file. Done when creating, updating, drafts, API failures, oversized notes and running twice are tested without using the network.
- [x] **M4 Release pipeline.** The workflow described below. Done when it passes actionlint and the logic for moving `v1` is tested.
- [ ] **M5 v1.0.0.** README and first release. Done when the release is published, `v1` and `v1.0.0` point to the same commit, and another repository has used `@v1` successfully.

The README follows the style of the Krate README: a centred header, short highlights, then the one-step setup, a sample of the output, then message customisation with examples to copy, then inputs and outputs.

## Versions and releases

### Branches

Work happens on `dev`, and pre-releases are tagged there. `main` holds stable releases: merge `dev` into `main` with a merge commit or a fast-forward, never a squash, then tag `main`. Both names are the defaults of the action, so the workflow does not pass them.

### Tags

Releasing `v1.0.5` does two things:

- Creates `v1.0.5`, which never moves or gets deleted, so `@v1.0.5` always works.
- Moves `v1` to the same commit, so `@v1` users get the update.

Pre-releases can be `alpha`, `beta` or `rc`, written as `vX.Y.Z-alpha.N`. Each kind has its own floating tag, and none of them ever moves `v1`:

- `v1.1.0-alpha.1` moves `v1-alpha`.
- `v1.1.0-beta.1` moves `v1-beta`.
- `v1.1.0-rc.1` moves `v1-rc`.

A stable release moves only `v1`, so `v1-alpha`, `v1-beta` and `v1-rc` stay on their last pre-release until the next one.

Older exact versions such as `@v1.0.4` keep working. A future `v2.0.0` creates `v2` and leaves `v1` where it is.

- Patch: bug fixes. Minor: new features that change nothing for existing users. Major: anything that could break a workflow or a config file.
- A noticeable change to the default notes is at least a minor version.
- Move a floating tag only when the new version is the highest one it covers, so re-running an old release cannot move users backwards.

### Workflows

`ci.yml` only runs the checks, on every branch push and on pull requests. `release.yml` runs when a `vX.Y.Z` tag, or an `alpha`, `beta` or `rc` pre-release of one, is pushed. It calls `ci.yml` first, and its release job runs only if that passes:

1. Check that the tag is one of these and that `RELEASELOG_PAT` is available.
2. Publish the release with `uses: ./`, so the action releases itself.
3. Move the floating tag.
4. Commit the version to `package.json` and `package-lock.json`, on `dev` for a pre-release and on `main` for a stable release. A stable release then merges `main` into `dev`, or warns if that conflicts. A branch never goes back to a lower version.

- The version commit comes after the tag, because a tag never moves. The tagged commit therefore still holds the previous version in `package.json`, which nothing in the action reads.
- `.releaselog.yml` excludes bots, so the version commits stay out of the notes.
- CI also checks that the committed bundle matches the source.
- Moving a floating tag needs a token with Contents and Workflows write access, stored as `RELEASELOG_PAT`. The default `GITHUB_TOKEN` is refused when the commit changes workflow files, which is what broke releases in the old repository.
- Use `contents: read` by default and `contents: write` only in the release job.
- Pass workflow values to scripts through `env`, never `${{ }}` inside `run`.
- Look up the current major version of every action used.

### Setup only the user can do

Confirm these before M5:

- The old repository is deleted or renamed, and the new one exists as `devs-des1re/releaselog`.
- The `RELEASELOG_PAT` secret is added.
- Private vulnerability reporting is turned on.

### Making a release

Only when the user asks:

1. Rebuild the bundle and run all checks, on `dev` for a pre-release. For a stable release, merge `dev` into `main` first and run them there.
2. Create the tag with `git tag <tag>`. Do not change `package.json`, because the workflow does that.
3. Push the branch and the new tag together.
4. Confirm that the workflow passed, the release is published, its floating tag points to the new version, and `package.json` was updated. Then pull both branches. A pushed tag alone is not a release.

## Testing

- Test Git behaviour against real temporary repositories. Test GitHub calls with a fake client.
- Compare complete rendered notes, not fragments.
- Run the built bundle at least once in CI, not only the source.
- Every bug fix starts with a failing test.
