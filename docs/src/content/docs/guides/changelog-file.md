---
title: Changelog file
description: Add the notes of every release to a file such as CHANGELOG.md.
order: 3
---

# Changelog file

Set `changelog-file` to add the notes to a file as well:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    changelog-file: CHANGELOG.md
```

The action writes the file but does not commit it, so your workflow decides what happens next.

## Commit it to the main branch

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
          ref: main
          fetch-depth: 0
      - uses: devs-des1re/releaselog@v1
        with:
          changelog-file: CHANGELOG.md
      - name: Commit the changelog
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add CHANGELOG.md
          git diff --cached --quiet || git commit -m "docs: update the changelog for $TAG"
          git push
        env:
          TAG: ${{ github.ref_name }}
```

`ref: main` checks out the branch instead of the tag, so there is a branch to push to. The release still uses the tag that started the run. The config file is then read from `main` too.

Add this to leave the changelog commits out of your next notes:

```yaml title=".releaselog.yml"
exclude:
  bots: true
```

If `main` is protected, the push is refused unless the token is allowed to bypass the rules.

## How the file is written

- **Order** - the newest version is first, below the title of the file if it has one. An older version is added in its place between the others.
- **Heading** - each entry has the release title as a level 2 heading.
- **Existing text** - everything already in the file is kept.
- **Running a tag again** - its entry is replaced, never added twice.
- **Missing file** - it is created, including its folders.
- **Dry run** - the file is written in a dry run too, so you can look at it before you publish.

Each entry is wrapped in two hidden markers, such as `<!-- releaselog:v1.2.0 -->`. Keep them, because they are how the action finds the entry again. You can edit the text between them, but running that tag again replaces it.
