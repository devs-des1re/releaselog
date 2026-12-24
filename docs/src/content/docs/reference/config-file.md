---
title: Config file
description: Every key of .releaselog.yml with its default value.
order: 3
---

# Config file

This file contains every key with its default, so it gives the same notes as having no file. Copy only the parts you want to change.

```yaml title=".releaselog.yml"
title: "{tag}"
intro: ""
outro: ""
highlights: .github/releases/{tag}.md

sections:
  Breaking Changes: breaking
  Features: [feat, feature]
  Bug Fixes: [fix, bugfix, hotfix]
  Other Changes: "*"

exclude:
  types: []
  bots: false
  merges: true

template: |
  {intro}

  ## Changelog

  {changes}

  {contributors}

  {diff}

  {outro}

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

If you copy the whole file, remove the `highlights` line unless your template contains `{highlights}`. Otherwise the log shows a warning.

## Keys

| Key                          | Accepts                                     | Purpose                                       |
| ---------------------------- | ------------------------------------------- | --------------------------------------------- |
| `title`                      | text                                        | Name of the release                           |
| `intro`                      | text                                        | Text for the `{intro}` block                  |
| `outro`                      | text                                        | Text for the `{outro}` block                  |
| `highlights`                 | text                                        | Path of the file for the `{highlights}` block |
| `sections`                   | titles, each with a type or a list of types | Groups of commits, in order                   |
| `exclude.types`              | a type or a list of types                   | Commits to leave out                          |
| `exclude.bots`               | `true` or `false`                           | Leave out commits by bots                     |
| `exclude.merges`             | `true` or `false`                           | Leave out merge commits                       |
| `template`                   | text                                        | Layout of the message                         |
| `formats.section`            | text                                        | One section                                   |
| `formats.commit`             | text                                        | One commit                                    |
| `formats.contributors`       | text                                        | The author list                               |
| `formats.contributor`        | text                                        | One author                                    |
| `formats.new_contributors`   | text                                        | The list of first-time contributors           |
| `formats.new_contributor`    | text                                        | One first-time contributor                    |
| `formats.diff`               | text                                        | The comparison link                           |
| `formats.first_release_diff` | text                                        | The link on a first release                   |
| `formats.empty`              | text                                        | Text when there are no changes                |

## Rules

- A key without a value keeps its default. To make a text empty, write `""`.
- Types are not case sensitive.
- In `sections`, `breaking` and `"*"` have a special meaning. See [sections](/docs/customisation/sections).
- Blank lines at the end of a text are removed.
- If `intro`, `outro` or `highlights` is set but the template does not contain its block, the log shows a warning.
