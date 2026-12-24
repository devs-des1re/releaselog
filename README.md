<div align="center">

<img src="assets/logo.svg" alt="releaselog logo" width="96" height="96">

# releaselog

**Push a tag. Get clean release notes.**

A GitHub Action that turns the commits between two Git tags into clean, well
organised release notes and publishes them as a GitHub Release.

[![CI](https://img.shields.io/github/actions/workflow/status/devs-des1re/releaselog/ci.yml?branch=main&label=CI)](https://github.com/devs-des1re/releaselog/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/devs-des1re/releaselog?include_prereleases&label=release)](https://github.com/devs-des1re/releaselog/releases)
[![License](https://img.shields.io/github/license/devs-des1re/releaselog)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

## Highlights

- **No configuration needed** - one step in a workflow gives you notes that look good.
- **Fully customisable** - change the text, the [sections](#sections) or the [whole layout](#layout), without learning a templating language.
- **Predictable** - the same history and settings always give the same notes.
- **Contributors included** - authors are matched to their GitHub accounts and listed with their commits.
- **Stable and pre-releases** - each kind is released from [its own branch](#branches), with names you can change.
- **Safe to run again** - releasing a tag twice updates the release and never duplicates it.
- **Preview first** - see the finished notes on the workflow's summary page [without publishing](#preview).

## Getting Started

### Add the workflow

Save this as `.github/workflows/release.yml`:

```yaml
name: Release

on:
  push:
    tags: ["v*.*.*"]

permissions:
  contents: write

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: devs-des1re/releaselog@v1
```

`fetch-depth: 0` is required, because the notes are built from the full Git history.

### Push a tag

```sh
git tag v1.0.0
git push origin v1.0.0
```

### Pick a version

| Use                               | You get                                              |
| --------------------------------- | ---------------------------------------------------- |
| `@v1`                             | Every stable update of version 1                     |
| `@v1.0.0`                         | Exactly that version                                 |
| `@v1-alpha`, `@v1-beta`, `@v1-rc` | The newest pre-release of that kind, if there is one |

## Example Output

> ## Changelog
>
> ### Breaking Changes
>
> - feat(config)!: rename the output key ([abc1234](#example-output)) ([#14](#example-output))
>
> ### Features
>
> - feat: add custom sections ([def5678](#example-output)) ([#12](#example-output))
>
> ### Bug Fixes
>
> - fix: keep accented names intact ([9ab0123](#example-output))
>
> ### Other Changes
>
> - perf: speed up tag lookup ([4cd5678](#example-output))
>
> ### Authors
>
> - @devs-des1re (3 commits)
> - @octocat (1 commit)
>
> **Full diff:** [v1.0.4...v1.0.5](#example-output)

Commits are sorted by their [Conventional Commits](https://www.conventionalcommits.org) type, such as `feat:` or `fix:`. Commits without a type go in Other Changes, and empty sections are left out.

## Customisation

Add a `.releaselog.yml` file to the root of your repository. Every key is optional and changes only what it names.

### Text

```yaml
title: "My App {version}"
intro: Install it with `npm install my-app@{version}`.
outro: Need help? Open an issue.
```

`intro` goes above the notes and `outro` below them. The default title is `{tag}`.

### Sections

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
```

- **Order** - sections appear in the order you write them, and your list replaces the default one.
- **Matching** - `breaking` takes every breaking change. Each other commit goes in the first section that lists its type, and `"*"` takes the rest.
- **Excluding** - `types` leaves out commits by type, unless they are breaking. `bots` leaves out every commit by a bot. Merge commits are left out unless you set `merges: false`.

### Layout

`template` controls the layout and `formats` controls how each piece looks. Set only the ones you want to change.

Show the author next to each change instead of in a list:

```yaml
template: |
  {intro}

  {changes}

  {diff}

  {outro}

formats:
  commit: "- {prefix}{description} by {author} ({sha}){pr}"
```

Welcome first-time contributors and add hand-written highlights:

```yaml
template: |
  {highlights}

  ## Changelog

  {changes}

  {new_contributors}

  {diff}
```

Write the highlights for `v1.2.0` in `.github/releases/v1.2.0.md` before you push the tag, or set `highlights` to use another path. If there is no file, the block is left out.

Collapse every section:

```yaml
formats:
  section: |
    <details>
    <summary>{title}</summary>

    {items}

    </details>
```

<details>
<summary>All defaults</summary>

```yaml
title: "{tag}"
intro: ""
outro: ""

sections:
  Breaking Changes: breaking
  Features: [feat, feature]
  Bug Fixes: [fix, bugfix, hotfix]
  Other Changes: "*"

exclude:
  types: []
  bots: false
  merges: true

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

</details>

### Blocks

Use these in `template`. An empty block disappears along with the blank lines around it, and the log warns you if a section with commits is left out.

| Block                 | Inserts                                  |
| --------------------- | ---------------------------------------- |
| `{intro}`, `{outro}`  | Your `intro` and `outro` texts           |
| `{changes}`           | Every section, in order                  |
| `{changes:Bug Fixes}` | One section by its title                 |
| `{contributors}`      | Everyone with a commit in the release    |
| `{new_contributors}`  | First-time contributors                  |
| `{highlights}`        | Your hand-written notes for this release |
| `{diff}`              | The comparison link                      |

### Placeholders

Use these in your texts and `formats`.

| Where                              | Placeholders                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Anywhere                           | `{tag}`, `{version}`, `{previous_tag}`, `{date}`, `{owner}`, `{repo}`, `{repo_url}`, `{compare_url}` |
| `commit`                           | `{description}`, `{prefix}`, `{scope}`, `{type}`, `{sha}`, `{pr}`, `{author}`                        |
| `contributor`, `new_contributor`   | `{author}`, `{commits}`                                                                              |
| `section`                          | `{title}`, `{items}`                                                                                 |
| `contributors`, `new_contributors` | `{items}`                                                                                            |

- `{version}` is the tag without its leading `v`.
- `{prefix}` is the start of a Conventional Commit, such as `feat(ui): `. To leave it out and show only the scope in bold, use `{scope}` instead.
- `{prefix}`, `{scope}` and `{pr}` include their own spacing, so they leave no gap when a commit has none.
- An unknown placeholder is left as written, with a warning in the log.

### Preview

Every run writes the finished title and notes to the workflow's summary page. To try out a message without publishing, add a workflow that you start by hand with an existing tag:

```yaml
name: Preview release notes

on:
  workflow_dispatch:
    inputs:
      tag:
        description: Existing tag to preview
        required: true

permissions:
  contents: read

jobs:
  preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: devs-des1re/releaselog@v1
        with:
          tag: ${{ inputs.tag }}
          dry-run: true
```

## Inputs

| Input            | Default                    | Purpose                                                     |
| ---------------- | -------------------------- | ----------------------------------------------------------- |
| `token`          | `${{ github.token }}`      | Token with `contents: write`                                |
| `tag`            | tag that triggered the run | Tag to release                                              |
| `previous-tag`   | found automatically        | Start of the range                                          |
| `main-branch`    | `main`, if it exists       | Branch that stable releases must be on                      |
| `dev-branch`     | `dev`, if it exists        | Branch that pre-releases must be on                         |
| `config`         | `.releaselog.yml`          | Config file path                                            |
| `draft`          | `false`                    | Publish as a draft                                          |
| `prerelease`     | `auto`                     | `auto` follows the tag, or `true` or `false`                |
| `dry-run`        | `false`                    | Generate everything without publishing                      |
| `changelog-file` | empty                      | Also add the notes to this file, for example `CHANGELOG.md` |

## Outputs

| Output         | Value                                         |
| -------------- | --------------------------------------------- |
| `notes`        | The finished release notes                    |
| `tag`          | The tag that was released                     |
| `previous-tag` | Start of the range, empty for a first release |
| `release-url`  | Link to the release, empty for a dry run      |

## Branches

| Release     | Example tag     | Must be on | Change it with |
| ----------- | --------------- | ---------- | -------------- |
| Stable      | `v1.1.0`        | `main`     | `main-branch`  |
| Pre-release | `v1.1.0-beta.1` | `dev`      | `dev-branch`   |

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    main-branch: stable
    dev-branch: next
```

- **Wrong branch** - the action stops before publishing. Push the branch before the tag, or both together.
- **One branch for everything** - there is nothing to set up, because a default branch that does not exist is not checked.
- **After a stable release** - merge `main` back into `dev`, so the next pre-release starts from that version.

## Good to Know

- **Range** - the notes start at the highest earlier version in the history of the tag. A stable release skips pre-releases, so `v1.1.0` covers everything since `v1.0.0`, not since `v1.1.0-rc.1`.
- **Running a tag again** - the title and text of the release are replaced. Put hand-written notes in `intro`, `outro` or the highlights file instead of editing the release on GitHub.
- **Changelog file** - the action writes the file but does not commit it. A dry run writes it too.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up the project and propose a change. Report security problems through the [security policy](SECURITY.md).

## License

[MIT](LICENSE) © Arjun Patel
