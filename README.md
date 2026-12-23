# releaselog

[![CI](https://img.shields.io/github/actions/workflow/status/devs-des1re/releaselog/ci.yml?branch=main&label=CI)](https://github.com/devs-des1re/releaselog/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/devs-des1re/releaselog)](https://github.com/devs-des1re/releaselog/releases/latest)
[![License](https://img.shields.io/github/license/devs-des1re/releaselog)](LICENSE)

A GitHub Action that turns the commits between two Git tags into clean, well organised release notes and publishes them as a GitHub Release.

- The notes look good with no configuration.
- Every part of the message can be changed, without learning a templating language.
- The same history and settings always give the same notes.

## Setup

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

Then push a version tag:

```sh
git tag v1.0.0
git push origin v1.0.0
```

`fetch-depth: 0` is required, because the notes are built from the full Git history.

Use `@v1` to receive updates, or pin an exact version such as `@v1.0.0`. Pre-releases never change `@v1`. To test them, use `@v1-alpha`, `@v1-beta` or `@v1-rc`, which follow the newest pre-release of that kind once there is one.

## Sample output

> ## Changelog
>
> ### Breaking Changes
>
> - **config:** rename the output key ([abc1234](#sample-output)) ([#14](#sample-output))
>
> ### Features
>
> - add custom sections ([def5678](#sample-output)) ([#12](#sample-output))
>
> ### Bug Fixes
>
> - keep accented names intact ([9ab0123](#sample-output))
>
> ### Other Changes
>
> - speed up tag lookup ([4cd5678](#sample-output))
>
> ### Authors
>
> - @devs-des1re (3 commits)
> - @octocat (1 commit)
>
> **Full diff:** [v1.0.4...v1.0.5](#sample-output)

Commits are sorted by their [Conventional Commits](https://www.conventionalcommits.org) type, such as `feat:` or `fix:`. Commits without a type go in Other Changes, and empty sections are left out.

## Customise the message

Add a `.releaselog.yml` file to the root of your repository. Every key is optional and changes only what it names.

### 1. Add text

```yaml
title: "My App {version}"
intro: Install it with `npm install my-app@{version}`.
outro: Need help? Open an issue.
```

`intro` goes above the notes and `outro` below them. The default title is `{tag}`.

### 2. Change the sections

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

- Sections appear in the order you write them, and your list replaces the default one.
- `breaking` takes every breaking change. Each other commit goes in the first section that lists its type, and `"*"` takes the rest.
- `exclude` leaves out commits by type, unless they are breaking, and every commit by a bot. Merge commits are left out unless you set `merges: false`.

### 3. Redesign the message

`template` controls the layout and `formats` controls how each piece looks. Set only the ones you want to change.

Show the author next to each change instead of in a list:

```yaml
template: |
  {intro}

  {changes}

  {diff}

  {outro}

formats:
  commit: "- {scope}{description} by {author} ({sha}){pr}"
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

Write the highlights for `v1.2.0` in `.github/releases/v1.2.0.md` before you push the tag. If there is no file, the block is left out. Set `highlights` to use another path.

Collapse every section:

```yaml
formats:
  section: |
    <details>
    <summary>{title}</summary>

    {items}

    </details>
```

To place sections one by one, use their titles in the template, for example `{changes:Bug Fixes}`. The log warns you if the template leaves out a section that has commits.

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
  commit: "- {scope}{description} ({sha}){pr}"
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

#### Blocks for `template`

| Block                 | Inserts                                  |
| --------------------- | ---------------------------------------- |
| `{intro}`, `{outro}`  | Your `intro` and `outro` texts           |
| `{changes}`           | Every section, in order                  |
| `{changes:Bug Fixes}` | One section by its title                 |
| `{contributors}`      | Everyone with a commit in the release    |
| `{new_contributors}`  | First-time contributors                  |
| `{highlights}`        | Your hand-written notes for this release |
| `{diff}`              | The comparison link                      |

An empty block disappears along with the blank lines around it.

#### Placeholders for text

| Where                              | Placeholders                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Anywhere                           | `{tag}`, `{version}`, `{previous_tag}`, `{date}`, `{owner}`, `{repo}`, `{repo_url}`, `{compare_url}` |
| `commit`                           | `{description}`, `{scope}`, `{type}`, `{sha}`, `{pr}`, `{author}`                                    |
| `contributor`, `new_contributor`   | `{author}`, `{commits}`                                                                              |
| `section`                          | `{title}`, `{items}`                                                                                 |
| `contributors`, `new_contributors` | `{items}`                                                                                            |

`{version}` is the tag without its leading `v`. `{scope}` and `{pr}` include their own spacing, so they leave no gap when a commit has none. An unknown placeholder is left as written, with a warning in the log.

### Preview the result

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

By default, stable releases such as `v1.1.0` must be on `main`, and pre-releases such as `v1.1.0-beta.1` must be on `dev`. The action stops before publishing if a tag is on the wrong branch.

If your branches have other names, set them:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    main-branch: stable
    dev-branch: next
```

If you use one branch for everything, there is nothing to set up. A default branch that does not exist is not checked. Push the branch before the tag, or both together.

After a stable release, merge `main` back into `dev`, so the next pre-release starts from that version.

## Good to know

- **Range:** the notes start at the highest earlier version in the history of the tag. A stable release skips pre-releases, so `v1.1.0` covers everything since `v1.0.0`, not since `v1.1.0-rc.1`.
- **Running a tag again:** the release is updated, never duplicated. Its title and text are replaced, so put hand-written notes in `intro`, `outro` or the highlights file instead of editing the release on GitHub.
- **Changelog file:** the action writes the file but does not commit it. A dry run writes it too.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up the project and propose a change. Report security problems through the [security policy](SECURITY.md).

## License

[MIT](LICENSE)
