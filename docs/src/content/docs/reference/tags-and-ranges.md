---
title: Tags and ranges
description: How the start of the notes is found.
order: 6
---

# Tags and ranges

The notes cover every commit that is in the history of the tag but not in the history of the previous tag.

## The previous tag

If you set the `previous-tag` input, it is used. Otherwise the action takes the highest version that:

- is a full version, such as `v1.2.3` or `1.2.3`,
- is lower than the tag being released,
- is in the history of that tag, and
- is stable, if the tag being released is stable.

| Releasing       | Existing tags                              | Starts at        |
| --------------- | ------------------------------------------ | ---------------- |
| `v1.0.0`        | none                                       | the first commit |
| `v1.1.0`        | `v1`, `v1.0.0`, `v1.0.1`                   | `v1.0.1`         |
| `v1.1.0-beta.1` | `v1.0.0`                                   | `v1.0.0`         |
| `v1.1.0-beta.2` | `v1.0.0`, `v1.1.0-beta.1`                  | `v1.1.0-beta.1`  |
| `v1.1.0`        | `v1.0.0`, `v1.1.0-beta.1`, `v1.1.0-beta.2` | `v1.0.0`         |

Floating tags such as `v1` or `v1.1` are ignored. Versions are compared by the rules of [Semantic Versioning](https://semver.org), so `v1.10.0` is higher than `v1.9.0`.

Because only lower versions in the history count, a fix tagged `v1.0.2` starts at `v1.0.1`, even when `v2.0.0` already exists.

## First release

Without an earlier version, all commits are listed and the link at the end leads to the commit list instead of a comparison.

## Tags that are not full versions

A tag such as `release-5` or `v1.2` can be released, but its previous tag cannot be found. Set `previous-tag` yourself. The branch check is skipped for these tags.

## Tags and branches with the same name

A tag is always looked up as a tag. A branch with the same name is never used by mistake.
