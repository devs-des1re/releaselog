---
title: Inputs
description: Every input of the action.
order: 1
---

# Inputs

All inputs are optional. Set them under `with`:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    draft: true
    changelog-file: CHANGELOG.md
```

| Input            | Default                        | Purpose                                      |
| ---------------- | ------------------------------ | -------------------------------------------- |
| `token`          | `${{ github.token }}`          | Token with `contents: write`                 |
| `tag`            | the tag that triggered the run | Tag to release                               |
| `previous-tag`   | found automatically            | Start of the range                           |
| `main-branch`    | `main`, if it exists           | Branch that stable releases must be on       |
| `dev-branch`     | `dev`, if it exists            | Branch that pre-releases must be on          |
| `config`         | `.releaselog.yml`              | Path of the config file                      |
| `draft`          | `false`                        | Publish as a draft                           |
| `prerelease`     | `auto`                         | `auto` follows the tag, or `true` or `false` |
| `dry-run`        | `false`                        | Generate everything without publishing       |
| `changelog-file` | empty                          | Also add the notes to this file              |

## Details

### token

Used to publish the release and to look up accounts. The default token of the job is enough when it has `contents: write`. A dry run needs only `contents: read`.

### tag

Required when the run was not started by a tag push. The tag must exist in the checkout.

### previous-tag

Use it to choose another start, or when your tags are not full versions. The run fails if the tag does not exist. See [tags and ranges](/docs/reference/tags-and-ranges).

### main-branch and dev-branch

A default branch that does not exist is not checked. A branch you name must exist. See [branches and pre-releases](/docs/guides/branches).

### config

A missing `.releaselog.yml` is fine. If you set another path, the file must exist.

### draft

Applies when the release is created or is still a draft. A public release never goes back to a draft.

### prerelease

Changes only the label on GitHub. The branch and the range always follow the tag.

### dry-run

Writes the summary, the outputs and the changelog file, but does not publish.

### changelog-file

The path is relative to the root of the repository. The file is written but not committed. See [changelog file](/docs/guides/changelog-file).
