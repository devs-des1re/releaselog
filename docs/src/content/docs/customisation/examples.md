---
title: Examples
description: Finished config files to copy and adjust.
order: 5
---

# Examples

Copy one into `.releaselog.yml` and [preview it](/docs/guides/preview) with a tag you already have.

## Plain list

No headings and no authors, only the changes:

```yaml title=".releaselog.yml"
template: |
  {changes}

  {diff}

sections:
  Changes: "*"

formats:
  section: "{items}"
  commit: "- {description} ({sha})"
```

```md
- add dark mode ([abc1234](commit-url))
- keep the session after a restart ([def5678](commit-url))

**Full diff:** [v1.1.0...v1.2.0](compare-url)
```

## Author on every line

```yaml title=".releaselog.yml"
template: |
  {intro}

  {changes}

  {diff}

  {outro}

formats:
  commit: "- {prefix}{description} by {author} ({sha}){pr}"
```

```md
### Features

- feat(ui): add dark mode by @octocat ([abc1234](commit-url)) ([#12](pr-url))

### Bug Fixes

- fix: keep the session after a restart by @devs-des1re ([def5678](commit-url))

**Full diff:** [v1.1.0...v1.2.0](compare-url)
```

## User-facing changes only

Shows breaking changes, features and fixes, and hides maintenance work:

```yaml title=".releaselog.yml"
sections:
  Important: breaking
  New: feat
  Fixed: fix

exclude:
  types: [build, chore, ci, docs, perf, refactor, style, test]
  bots: true

formats:
  commit: "- {scope}{description}{pr}"
```

A commit without a type has no section here, so it is left out with a warning.

## Collapsed sections

```yaml title=".releaselog.yml"
formats:
  section: |
    <details>
    <summary>{title}</summary>

    {items}

    </details>
```

Keep the blank lines, or GitHub does not render the list.

## Collapse only the small changes

```yaml title=".releaselog.yml"
template: |
  {changes:Breaking Changes}

  {changes:Features}

  {changes:Bug Fixes}

  <details>
  <summary>Everything else</summary>

  {changes:Other Changes}

  </details>

  {contributors}

  {diff}
```

The `<details>` lines are plain text in the template, so they stay even when Other Changes is empty.

## Welcome new contributors

```yaml title=".releaselog.yml"
template: |
  {highlights}

  ## Changelog

  {changes}

  {new_contributors}

  {diff}

formats:
  new_contributor: "- Welcome {author}, with {commits}"
```

## Download links

```yaml title=".releaselog.yml"
title: "{repo} {version}"
outro: |
  ### Downloads

  - [Windows]({repo_url}/releases/download/{tag}/app-windows.zip)
  - [macOS]({repo_url}/releases/download/{tag}/app-macos.zip)
  - [Linux]({repo_url}/releases/download/{tag}/app-linux.tar.gz)
```

The action does not upload files. See [release assets](/docs/guides/workflows#upload-release-assets) for a step that does.
