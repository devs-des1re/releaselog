---
title: Customisation
description: How the config file works and which level to start with.
order: 3
---

# Customisation

Everything about the message is set in an optional file at the root of your repository, named `.releaselog.yml`. Every key is optional and changes only what it names.

There are three levels. Start with the first and go further only if you need to.

| Level                                       | Keys                      | Use it to                                      |
| ------------------------------------------- | ------------------------- | ---------------------------------------------- |
| [1. Text](/docs/customisation/text)         | `title`, `intro`, `outro` | Name the release and add text around the notes |
| [2. Sections](/docs/customisation/sections) | `sections`, `exclude`     | Rename, reorder, add or leave out changes      |
| [3. Layout](/docs/customisation/layout)     | `template`, `formats`     | Redesign the message                           |

You can also add [hand-written highlights](/docs/customisation/highlights) for a single release, or start from one of the [examples](/docs/customisation/examples).

## A small example

```yaml title=".releaselog.yml"
title: "My App {version}"
outro: Need help? Open an issue.

exclude:
  types: [chore, ci]
```

This names the release `My App 1.2.0`, adds a line at the bottom and leaves out maintenance commits. Everything else keeps its default.

## Which version of the file is used

The file is read from the checkout. On a tag push that is the tagged commit, so commit your changes before you create the tag.

To keep the file somewhere else, set the `config` input:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    config: .github/releaselog.yml
```

## Quotes in YAML

Some values need quotes, or YAML reads them as something other than text:

| Value                            | Write it like this               |
| -------------------------------- | -------------------------------- |
| Starts with `{`                  | `title: "{repo} {version}"`      |
| Contains a colon and a space     | `intro: "Note: read this first"` |
| Is a star                        | `Other Changes: "*"`             |
| Starts with a hyphen and a space | `commit: "- {description}"`      |
| Is only a number                 | `title: "2026"`                  |

For more than one line, use `|` and indent the text:

```yaml
intro: |
  Thanks for using {repo}.

  Update with `npm install {repo}@{version}`.
```

## Mistakes in the file

The action checks the file before it publishes anything:

- **A wrong value** stops the run. The error names the key and what it accepts.
- **An unknown key or placeholder** gives a warning with the closest match, and the run continues.

Warnings appear on the page of the workflow run. [Preview the notes](/docs/guides/preview) to check a change before you release.
