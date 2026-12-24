---
title: Getting started
description: Add the workflow, push a tag and publish your first release.
order: 2
---

# Getting started

## Add the workflow

Create this file in your repository:

```yaml title=".github/workflows/release.yml"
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

Two settings are required:

- `fetch-depth: 0` downloads the full Git history. The notes are built from it, so the action stops on a shallow checkout.
- `contents: write` lets the job create the release.

:::note
The filter `v*.*.*` matches full versions such as `v1.2.0`. It ignores floating tags such as `v1`, which should not have a release of their own.
:::

## Push a tag

Commit and push the workflow first, then tag the commit you want to release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Open the Actions tab to follow the run. When it finishes, the release is on the Releases page and the same notes are on the summary page of the run.

The first release lists the whole history, because there is no earlier version to start from.

## Write commits that sort well

The type at the start of a commit message decides its section:

| Commit message                 | Section          |
| ------------------------------ | ---------------- |
| `feat: add dark mode`          | Features         |
| `fix(login): keep the session` | Bug Fixes        |
| `feat!: drop the old API`      | Breaking Changes |
| `docs: explain the setup`      | Other Changes    |
| `Update the text on the page`  | Other Changes    |

You do not have to use types. Commits without one are listed in Other Changes.

## Pick a version

| Use                               | You get                                              |
| --------------------------------- | ---------------------------------------------------- |
| `@v1`                             | Every stable update of version 1                     |
| `@v1.0.0`                         | Exactly that version, which never changes            |
| `@v1-alpha`, `@v1-beta`, `@v1-rc` | The newest pre-release of that kind, if there is one |

`@v1` is the best choice for most projects. Anything that could break a workflow or a config file is released as a new major version.

## Run your checks first

To release only when your tests pass, put them in a job that the release job needs:

```yaml title=".github/workflows/release.yml"
name: Release

on:
  push:
    tags: ["v*.*.*"]

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci
      - run: npm test

  release:
    needs: test
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: devs-des1re/releaselog@v1
```

## Requirements

- **Runner** - the action runs on Node 24, which GitHub-hosted runners include. Keep self-hosted runners up to date, because old versions do not have it. The Node version used by the rest of your job is not changed.
- **Git** - it must be installed, which matters for jobs that run in a small container image.
- **GitHub Enterprise Server** - links and API calls use the address of your server, so there is nothing to set.

## Next steps

- [Change the text, sections or layout](/docs/customisation)
- [Preview the notes without publishing](/docs/guides/preview)
