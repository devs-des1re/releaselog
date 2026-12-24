---
title: Commits
description: How commit messages are read and shown.
order: 5
---

# Commits

## Types

The first line of a commit is read as described by [Conventional Commits](https://www.conventionalcommits.org):

```
feat(ui)!: add dark mode (#12)
```

| Part            | Meaning                |
| --------------- | ---------------------- |
| `feat`          | Type                   |
| `ui`            | Scope, optional        |
| `!`             | Breaking, optional     |
| `add dark mode` | Description            |
| `#12`           | Pull request, optional |

These types are always recognised: `feat`, `feature`, `fix`, `bugfix`, `hotfix`, `perf`, `refactor`, `docs`, `style`, `test`, `build`, `ci`, `chore` and `revert`.

Any other word before a colon counts as a type only if you list it in `sections` or `exclude.types`, or if it has a scope or a `!`. A message such as `Note: restart the server` is therefore kept as normal text.

Types are not case sensitive and are shown in lower case.

## Breaking changes

A commit is breaking when either of these is true:

- It has a `!` before the colon, such as `feat!:` or `fix(api)!:`.
- Its body has a line that starts with `BREAKING CHANGE:` or `BREAKING-CHANGE:`.

```
feat: read the config from a file

BREAKING CHANGE: the settings input was removed
```

The notes show the first line. The text after `BREAKING CHANGE:` is not included.

## Pull requests

A number in brackets at the end of the first line, such as `(#12)`, becomes the link to the pull request. GitHub adds it when you squash and merge.

## Merge commits

Merge commits are left out, and the commits they bring in are listed one by one. Set `exclude.merges` to `false` to list them too.

## Order

Within a section, commits are in the order of the Git log, newest first.

## How text is shown

- **Markdown** - escaped and shown as written, so a commit message cannot break the layout.
- **Mentions** - an `@name` in a commit message does not notify anyone.
- **Links** - web addresses stay clickable.
- **Languages** - names and messages in any language are kept as they are.
