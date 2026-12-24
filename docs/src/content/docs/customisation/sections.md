---
title: Sections
description: Rename, reorder, add and leave out groups of commits.
order: 2
---

# Sections

`sections` is a list of titles, each with the commit types it takes:

```yaml title=".releaselog.yml"
sections:
  Breaking Changes: breaking
  New Features: feat
  Speed: perf
  Bug Fixes: [fix, hotfix]
  Other Changes: "*"
```

- **Order** - sections appear in the order you write them.
- **Replacing** - your list replaces the whole default list, so include every section you want to keep.
- **Empty sections** - a section without commits is left out, including its heading.

## Default sections

```yaml
sections:
  Breaking Changes: breaking
  Features: [feat, feature]
  Bug Fixes: [fix, bugfix, hotfix]
  Other Changes: "*"
```

## How a commit finds its section

Every commit is listed once:

1. A breaking change goes in the section with `breaking`, wherever that section is in the list.
2. Any other commit goes in the first section that lists its type.
3. Everything left goes in the section with `"*"`, including commits without a type.

Without a `breaking` section, breaking changes are sorted by their type like any other commit.

Without a `"*"` section, commits that match nothing are left out, and a warning names their types. If you leave them out on purpose, list the types in `exclude` instead.

## Your own types

A type starts with a letter and can contain letters, numbers, hyphens and underscores. List it in a section, and commits such as `deps: update yaml` are sorted by it:

```yaml title=".releaselog.yml"
sections:
  Features: feat
  Bug Fixes: fix
  Dependencies: deps
  Other Changes: "*"
```

## Leave commits out

```yaml title=".releaselog.yml"
exclude:
  types: [chore, ci]
  bots: true
  merges: true
```

| Key      | Default | Leaves out                                                  |
| -------- | ------- | ----------------------------------------------------------- |
| `types`  | none    | Commits of these types, unless they are breaking            |
| `bots`   | `false` | Every commit by an author with `[bot]` in the name or email |
| `merges` | `true`  | Merge commits                                               |

Excluded commits do not count in the author list either. Someone whose only commits were excluded is not listed.

:::tip
Set `bots: true` if a bot updates your dependencies or commits version numbers. Those commits rarely matter to readers.
:::
