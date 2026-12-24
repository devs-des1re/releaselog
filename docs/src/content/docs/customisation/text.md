---
title: Text
description: Set the release title and add text above and below the notes.
order: 1
---

# Text

```yaml title=".releaselog.yml"
title: "My App {version}"
intro: Install it with `npm install my-app@{version}`.
outro: Need help? Open an issue.
```

| Key     | Default | Where it goes       |
| ------- | ------- | ------------------- |
| `title` | `{tag}` | Name of the release |
| `intro` | empty   | Above the notes     |
| `outro` | empty   | Below the notes     |

`intro` and `outro` are Markdown, so they can contain links, lists, images and code. The title is always a single line.

## Placeholders

A word in braces is replaced when the notes are written. For a release of `v1.2.0` after `v1.1.0` in `octo/my-app`:

| Placeholder      | Result                                                   |
| ---------------- | -------------------------------------------------------- |
| `{tag}`          | `v1.2.0`                                                 |
| `{version}`      | `1.2.0`                                                  |
| `{previous_tag}` | `v1.1.0`                                                 |
| `{date}`         | `2026-12-24`                                             |
| `{owner}`        | `octo`                                                   |
| `{repo}`         | `my-app`                                                 |
| `{repo_url}`     | `https://github.com/octo/my-app`                         |
| `{compare_url}`  | `https://github.com/octo/my-app/compare/v1.1.0...v1.2.0` |

These work in every text of the config file. See [placeholders](/docs/reference/placeholders) for the full list.

## A longer intro

````yaml title=".releaselog.yml"
intro: |
  Released on {date}.

  ```bash
  docker pull ghcr.io/{owner}/{repo}:{version}
  ```
````

An unknown placeholder is left as written, so braces in your own code samples are safe. The log shows a warning in case it was a typing mistake.
