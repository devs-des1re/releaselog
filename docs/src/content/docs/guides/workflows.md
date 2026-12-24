---
title: Workflows
description: Drafts, release assets, other tokens and using the notes in later steps.
order: 5
---

# Workflows

## Publish a draft

A draft is visible only to people who can write to the repository, so you can check it first:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    draft: true
```

Publish it on GitHub when it is ready. Running the tag again with `draft: false` publishes it as well. A release that is already public never goes back to a draft.

## Upload release assets

Create the release first, then upload the files to it:

```yaml
- uses: devs-des1re/releaselog@v1
  id: release
- name: Upload the files
  run: gh release upload "$TAG" build/*.zip --clobber
  env:
    GH_TOKEN: ${{ github.token }}
    TAG: ${{ steps.release.outputs.tag }}
```

## Use the notes in another step

Give the step an `id` and read its [outputs](/docs/reference/outputs). Pass them through `env`, not directly inside `run`, so text from a commit message can never run as a command:

```yaml
- uses: devs-des1re/releaselog@v1
  id: release
- name: Save the notes
  run: printf '%s\n' "$NOTES" > notes.md
  env:
    NOTES: ${{ steps.release.outputs.notes }}
```

Add `dry-run: true` to generate the notes without creating a release, for example when another tool publishes it.

## Release a tag by hand

Useful for a tag that was pushed before you added the action:

```yaml title=".github/workflows/release-tag.yml"
name: Release a tag

on:
  workflow_dispatch:
    inputs:
      tag:
        description: Existing tag to release
        required: true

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
        with:
          tag: ${{ inputs.tag }}
```

Running it for an older tag gives the notes of that version. Later versions are not included.

## Start another workflow from the release

GitHub does not start workflows that run `on: release` when the release was created with the default token. Use a personal access token with write access to Contents, saved as a secret:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    token: ${{ secrets.RELEASE_TOKEN }}
```

You can also add the work as another job that needs the release job, which requires no extra token.

## Tags with a prefix

The previous version is looked up only among tags such as `v1.2.3` or `1.2.3`. For other tags, such as `api-v1.2.3` in a repository with several projects, set the start of the range yourself:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    tag: api-v1.2.3
    previous-tag: api-v1.2.2
```

The notes list every commit in the range, not only those that changed one folder.
