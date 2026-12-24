---
title: Introduction
description: What releaselog does and what the release notes look like.
order: 1
---

# Introduction

releaselog is a GitHub Action. When you push a version tag, it reads the commits since the previous version, sorts them into sections and publishes them as a GitHub Release.

It works without a config file, and every part of the message can be changed when you want something different.

## What you get

These are the default notes:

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

- @devs-des1re (3 commits)
- @octocat (1 commit)

**Full diff:** [v1.0.4...v1.0.5](compare-url)
```

Sections without commits are left out, so most releases are shorter than this.

## How it works

1. **Find the range.** The notes start at the highest earlier version in the history of the tag. See [tags and ranges](/docs/reference/tags-and-ranges).
2. **Read the commits.** Each commit is sorted by its [Conventional Commits](https://www.conventionalcommits.org) type, such as `feat:` or `fix:`. See [commits](/docs/reference/commits).
3. **Find the authors.** Commit emails are matched to GitHub accounts. See [contributors](/docs/guides/contributors).
4. **Write the notes.** Your `.releaselog.yml` is applied, if there is one. See [customisation](/docs/customisation).
5. **Publish.** The release is created, or updated if the tag already has one. See [publishing](/docs/reference/publishing).

The same history and settings always give the same notes.

## Where to go next

| You want to                        | Read                                               |
| ---------------------------------- | -------------------------------------------------- |
| Set up the action                  | [Getting started](/docs/getting-started)           |
| Change the message                 | [Customisation](/docs/customisation)               |
| Copy a finished config             | [Examples](/docs/customisation/examples)           |
| Try the notes without publishing   | [Preview](/docs/guides/preview)                    |
| Release alpha, beta or rc versions | [Branches and pre-releases](/docs/guides/branches) |
| Look up an input or a config key   | [Reference](/docs/reference)                       |
| Fix an error                       | [Troubleshooting](/docs/troubleshooting)           |
