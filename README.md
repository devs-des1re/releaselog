<div align="center">

# releaselog

**Push a tag. Get clean release notes.**

[![CI](https://img.shields.io/github/actions/workflow/status/devs-des1re/releaselog/ci.yml?branch=main&label=CI)](https://github.com/devs-des1re/releaselog/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/devs-des1re/releaselog?label=release)](https://github.com/devs-des1re/releaselog/releases)
[![Node](https://img.shields.io/badge/Node-24-339933.svg)](https://nodejs.org)
[![License](https://img.shields.io/github/license/devs-des1re/releaselog)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

## Highlights

- **No configuration needed** - one step in a workflow turns the commits between two tags into a GitHub Release.
- **Fully customisable** - change the text, the sections or the whole layout, without learning a templating language.
- **Predictable** - the same history and settings always give the same notes.
- **Contributors included** - authors are matched to their GitHub accounts and listed with their commits.
- **Stable and pre-releases** - each kind is released from its own branch, with names you can change.
- **Safe to run again** - releasing a tag twice updates the release and never duplicates it.
- **Preview first** - see the finished notes on the summary page of the workflow run without publishing.

## Getting Started

Add a workflow to your repository:

`.github/workflows/release.yml`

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

Push a tag:

```sh
git tag v1.0.0
git push origin v1.0.0
```

The release then looks like this:

```md
## Changelog

### Features

- feat: add custom sections ([def5678](commit-url)) ([#12](pr-url))

### Bug Fixes

- fix: keep accented names intact ([9ab0123](commit-url))

### Authors

- @devs-des1re (1 commit)
- @octocat (1 commit)

**Full diff:** [v1.0.4...v1.0.5](compare-url)
```

`@v1` gets every stable update of version 1. Use an exact version such as `@v1.0.0` to stay on it.

## Usage

The message is customised in an optional `.releaselog.yml` at the root of your repository. Set only the keys you want to change.

### Add text

```yaml
title: "My App {version}"
intro: Install it with `npm install my-app@{version}`.
outro: Need help? Open an issue.
```

### Change the sections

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

### Redesign the message

```yaml
template: |
  {highlights}

  {changes}

  {new_contributors}

  {diff}

formats:
  commit: "- {prefix}{description} by {author} ({sha}){pr}"
```

### Preview without publishing

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    tag: v1.0.0
    dry-run: true
```

### Release from other branches

Stable tags must be on `main` and pre-release tags on `dev`, if those branches exist. To use other names:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    main-branch: stable
    dev-branch: next
```

## Configuration

Inputs of the action, all optional:

| Input            | Default                        | Purpose                                      |
| ---------------- | ------------------------------ | -------------------------------------------- |
| `token`          | `${{ github.token }}`          | Token with `contents: write`                 |
| `tag`            | the tag that triggered the run | Tag to release                               |
| `previous-tag`   | found automatically            | Start of the range                           |
| `main-branch`    | `main`, if it exists           | Branch that stable releases must be on       |
| `dev-branch`     | `dev`, if it exists            | Branch that pre-releases must be on          |
| `config`         | `.releaselog.yml`              | Path of the config file                      |
| `draft`          | `false`                        | Publish as a draft                           |
| `prerelease`     | `auto`                         | `auto` follows the tag, or `true` or `false` |
| `dry-run`        | `false`                        | Generate everything without publishing       |
| `changelog-file` | empty                          | Also add the notes to this file              |

Outputs for later steps:

| Output         | Value                                         |
| -------------- | --------------------------------------------- |
| `notes`        | The finished release notes                    |
| `tag`          | The tag that was released                     |
| `previous-tag` | Start of the range, empty for a first release |
| `release-url`  | Link to the release, empty for a dry run      |

## Documentation

The full documentation is at [releaselog.devs-des1re.com](https://releaselog.devs-des1re.com/docs/). Good places to start:

- [Customisation](https://releaselog.devs-des1re.com/docs/customisation/) - every level of the config file, with [examples to copy](https://releaselog.devs-des1re.com/docs/customisation/examples/).
- [Guides](https://releaselog.devs-des1re.com/docs/guides/) - previews, pre-releases, changelog files and release assets.
- [Reference](https://releaselog.devs-des1re.com/docs/reference/) - every input, output, key and placeholder.
- [Troubleshooting](https://releaselog.devs-des1re.com/docs/troubleshooting/) - what the errors and warnings mean.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up the project and propose a change. Report security problems through the [security policy](SECURITY.md).

## License

[MIT](LICENSE) © Arjun Patel
