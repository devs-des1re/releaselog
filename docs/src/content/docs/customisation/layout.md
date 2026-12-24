---
title: Layout
description: Redesign the message with template and formats.
order: 3
---

# Layout

`template` decides what the message contains and in which order. `formats` decides how each piece looks. Set only the ones you want to change.

## Template

This is the default:

```yaml title=".releaselog.yml"
template: |
  {intro}

  ## Changelog

  {changes}

  {contributors}

  {diff}

  {outro}
```

Move, remove or add blocks, and write any Markdown between them. The notes contain only what the template contains.

| Block                 | Inserts                                                   | In the default |
| --------------------- | --------------------------------------------------------- | -------------- |
| `{intro}`, `{outro}`  | Your `intro` and `outro` texts                            | Yes            |
| `{changes}`           | Every section, in order                                   | Yes            |
| `{changes:Bug Fixes}` | One section by its title                                  | No             |
| `{contributors}`      | Everyone with a commit in the release                     | Yes            |
| `{new_contributors}`  | [First-time contributors](/docs/guides/contributors)      | No             |
| `{highlights}`        | [Your hand-written notes](/docs/customisation/highlights) | No             |
| `{diff}`              | The comparison link                                       | Yes            |

### Empty blocks

An empty block disappears along with the blank lines around it. Other text in the template stays.

If a heading should disappear with its block, put the heading in the format of that block. This is why `### Authors` is part of `formats.contributors` and not of the template.

### Place sections one by one

Use the title of a section to put it exactly where you want it:

```yaml title=".releaselog.yml"
template: |
  {changes:Breaking Changes}

  {intro}

  {changes:Features}

  {changes:Bug Fixes}

  {changes:Other Changes}

  {diff}
```

If you leave out a section that has commits, a warning names it. Use either `{changes}` or the single sections, because using both lists commits twice.

## Formats

These are the defaults:

```yaml title=".releaselog.yml"
formats:
  section: |
    ### {title}

    {items}
  commit: "- {prefix}{description} ({sha}){pr}"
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

| Format               | Used for                                                 |
| -------------------- | -------------------------------------------------------- |
| `section`            | Each section, with its `{title}` and `{items}`           |
| `commit`             | Each commit                                              |
| `contributors`       | The author list around its `{items}`                     |
| `contributor`        | Each author                                              |
| `new_contributors`   | The list of first-time contributors around its `{items}` |
| `new_contributor`    | Each first-time contributor                              |
| `diff`               | The comparison link                                      |
| `first_release_diff` | The link when there is no earlier version                |
| `empty`              | The text for `{changes}` when there is nothing to list   |

### The commit line

For the commit `feat(ui): add dark mode (#12)`:

| Placeholder     | Inserts                                                  |
| --------------- | -------------------------------------------------------- |
| `{prefix}`      | `feat(ui):` and a space                                  |
| `{description}` | `add dark mode`                                          |
| `{scope}`       | `**ui:**` and a space                                    |
| `{type}`        | `feat`                                                   |
| `{sha}`         | The short commit hash, as a link                         |
| `{pr}`          | A space and `(#12)`, as a link to the pull request       |
| `{author}`      | `@login`, or the plain name if there is no known account |

`{prefix}`, `{scope}` and `{pr}` include their own spaces, so they leave no gap when a commit has none. Do not add a space next to them.

Three common variations:

```yaml
formats:
  commit: "- {description}"
```

```yaml
formats:
  commit: "- {scope}{description} ({sha}){pr}"
```

```yaml
formats:
  commit: "- {prefix}{description} by {author} ({sha}){pr}"
```

They give, in this order:

```md
- add dark mode
- **ui:** add dark mode ([abc1234](commit-url)) ([#12](pr-url))
- feat(ui): add dark mode by @octocat ([abc1234](commit-url)) ([#12](pr-url))
```

There are no conditions or loops. If a layout seems to need one, look for a block or a format that already disappears when it is empty.
