---
title: Preview
description: See the finished title and notes without publishing a release.
order: 1
---

# Preview

Every run writes the finished title and notes to the summary page of the workflow run. With `dry-run: true`, nothing is published.

## A workflow you start by hand

```yaml title=".github/workflows/preview.yml"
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

A dry run does not write to GitHub, so `contents: read` is enough.

GitHub shows the Run workflow button only for workflows on the default branch, so merge this file first.

## Try out a config change

:::steps
::step Push the change to a branch
Edit `.releaselog.yml` on a branch of its own and push it.
::step Start the preview
Open the Actions tab, choose Preview release notes, pick your branch and enter a tag you already have.
::step Read the summary
Open the run. The title and notes are on its summary page, along with any warnings about the config.
:::

The history comes from the tag and the config comes from the branch, so you can test a new layout against an old release.

## Preview the next release

The tag has to exist, but it does not have to be on GitHub. Create it inside the job, on the commit that was checked out:

```yaml
steps:
  - uses: actions/checkout@v7
    with:
      fetch-depth: 0
  - run: git tag v1.3.0
  - uses: devs-des1re/releaselog@v1
    with:
      tag: v1.3.0
      dry-run: true
```

The tag disappears with the job. The [branch rules](/docs/guides/branches) still apply, so run this on the branch you release from.
