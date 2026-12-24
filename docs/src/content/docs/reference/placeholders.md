---
title: Placeholders
description: Every placeholder and block, and where each one works.
order: 4
---

# Placeholders

## Anywhere

These work in `title`, `intro`, `outro`, `highlights`, `template`, every format and the highlights file.

| Placeholder      | Inserts                                                          |
| ---------------- | ---------------------------------------------------------------- |
| `{tag}`          | The tag, such as `v1.2.0`                                        |
| `{version}`      | The tag without its leading `v`                                  |
| `{previous_tag}` | Start of the range, empty on a first release                     |
| `{date}`         | Date of the tagged commit in UTC, as `YYYY-MM-DD`                |
| `{owner}`        | Owner of the repository                                          |
| `{repo}`         | Name of the repository                                           |
| `{repo_url}`     | Link to the repository                                           |
| `{compare_url}`  | Link to the comparison, or to the commit list on a first release |

`{date}` comes from the commit and not from the clock, so running a tag again gives the same notes.

## In the template

| Block                | Inserts                                                   | Empty when                              |
| -------------------- | --------------------------------------------------------- | --------------------------------------- |
| `{intro}`            | The `intro` text                                          | It is not set                           |
| `{outro}`            | The `outro` text                                          | It is not set                           |
| `{changes}`          | Every section, or `formats.empty` if there are no changes | `formats.empty` is empty too            |
| `{changes:Title}`    | The section with that title                               | The section has no commits              |
| `{contributors}`     | `formats.contributors`                                    | There are no commits                    |
| `{new_contributors}` | `formats.new_contributors`                                | Nobody is new, or it is a first release |
| `{highlights}`       | The highlights file                                       | The file does not exist                 |
| `{diff}`             | `formats.diff` or `formats.first_release_diff`            | The format is empty                     |

## In formats

| Format                             | Placeholders                                                                  |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `section`                          | `{title}`, `{items}`                                                          |
| `commit`                           | `{description}`, `{prefix}`, `{scope}`, `{type}`, `{sha}`, `{pr}`, `{author}` |
| `contributors`, `new_contributors` | `{items}`                                                                     |
| `contributor`, `new_contributor`   | `{author}`, `{commits}`                                                       |

- `{commits}` is written out, as `1 commit` or `4 commits`.
- `{sha}` and `{pr}` are links.
- `{prefix}`, `{scope}` and `{pr}` include their own spaces. The [layout page](/docs/customisation/layout#the-commit-line) shows an example of each.

## Rules

- **Unknown placeholders** - left as written, with a warning that suggests the closest match.
- **Empty lines** - a line that is empty once its placeholders are filled is removed, along with the blank lines around it. This works in formats too.
- **One pass** - inserted text is never scanned again, so a commit message that contains `{tag}` is shown as written.
