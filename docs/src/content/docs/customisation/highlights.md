---
title: Highlights
description: Add hand-written notes to a single release.
order: 4
---

# Highlights

Generated notes list what changed. Highlights let you explain what matters, in your own words, for one release.

## Set it up

Add the block to your template:

```yaml title=".releaselog.yml"
template: |
  {highlights}

  ## Changelog

  {changes}

  {contributors}

  {diff}
```

## Write a file for the release

Name it after the tag:

```md title=".github/releases/v1.2.0.md"
## Dark mode

{repo} {version} follows the theme of your system. You can also pick one in the settings.
```

Commit it before you create the tag, because the file is read from the checkout. [Placeholders](/docs/reference/placeholders#anywhere) such as `{version}` are filled in.

A release without a file has no highlights. That is normal and gives no warning.

## Use another path

`highlights` is the path of the file, relative to the root of the repository. This is the default:

```yaml
highlights: .github/releases/{tag}.md
```

For example, to use `notes/1.2.0.md`:

```yaml title=".releaselog.yml"
highlights: notes/{version}.md
```

:::warning
Do not write notes by editing the release on GitHub. Running the tag again replaces the title and text of the release.
:::
