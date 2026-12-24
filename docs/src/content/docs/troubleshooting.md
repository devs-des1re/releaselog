---
title: Troubleshooting
description: What the errors and warnings mean and how to fix them.
order: 6
---

# Troubleshooting

Errors stop the run. Except for a failed publish, they happen before anything reaches GitHub. Warnings never stop a release.

## Errors

### The checkout is shallow

The history was not downloaded. Set `fetch-depth: 0`:

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0
```

### No tag to release

The run was not started by a tag push. Set the `tag` input, as in [release a tag by hand](/docs/guides/workflows#release-a-tag-by-hand).

### The tag does not exist in this checkout

Check the spelling and that the tag was pushed.

### The tag is not a full version

The previous tag can be found only for versions such as `v1.2.3`. Set the `previous-tag` input, or use a full version.

### The tag is not on the branch

Stable versions must be on `main` and pre-releases on `dev`. The usual causes are:

- The tag was pushed before the branch. Push the branch, then run the workflow again.
- You release from another branch. Set `main-branch` or `dev-branch`.
- The branch was squashed or rebased after the tag was created, so the tagged commit is no longer on it. Tag the new commit instead.

See [branches and pre-releases](/docs/guides/branches).

### The branch from the input does not exist

A branch named in `main-branch` or `dev-branch` was not found. Check the spelling, or remove the input to use the default.

### The config file does not exist

The `config` input points to a file that is not in the checkout. The path is relative to the root of the repository.

### The config file is not valid YAML

Put quotes around a value that starts with `{`, contains a colon or is a star. See [quotes in YAML](/docs/customisation#quotes-in-yaml).

### The config file has mistakes

Each line of the error names a key and what it accepts. All mistakes are listed at once. See the [config file reference](/docs/reference/config-file).

### Could not publish the release

If GitHub answered with 401, 403 or 404, the token cannot write to the repository. Add this to the workflow or the job:

```yaml
permissions:
  contents: write
```

The notes are still on the summary page of the run.

## Warnings

### Unknown key or unknown placeholder

The name is probably misspelled, and the warning suggests the closest match. If the braces are part of your own text, ignore it.

### No section lists the type

Some commits were left out because there is no `"*"` section. Add one, or list the types in `exclude.types` if you do not want them.

### The template leaves out a section

A section has commits but the template does not show it. Add `{changes}` or `{changes:Title}`.

### The template lists a section twice

The template has `{changes}` and also a block for that section. Remove one of them.

### Could not look up GitHub logins

GitHub did not answer or the rate limit was reached, so some authors are shown by name. Run the workflow again later to update the release.

### The end was cut off

The notes were longer than GitHub allows. See [long notes](/docs/reference/publishing#long-notes).

## Unexpected notes

### Too many commits are listed

The previous version was not found. It must be a full version in the history of the tag. If tags were moved, or branches were joined with a squash, set `previous-tag`.

### There are no changes

Every commit was excluded, or the tag is on the same commit as the previous one.

### A commit is in the wrong section

Its type is read from the first line only. See [commits](/docs/reference/commits).

### An author is shown without a link

The email of the commit does not belong to a GitHub account. The author can add it in their GitHub email settings, and running the tag again then updates the release.

## Still stuck

Ask a question or report a bug on [GitHub](https://github.com/devs-des1re/releaselog/issues/new/choose). Include the version of the action, the workflow step, your config file and the relevant part of the log.

For security problems, follow the [security policy](https://github.com/devs-des1re/releaselog/blob/main/SECURITY.md) instead.
