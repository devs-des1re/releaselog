---
title: Publishing
description: What happens when a release is created, updated or fails.
order: 7
---

# Publishing

## Order of a run

1. The inputs, the config file, the tag and the branch are checked.
2. The notes are written to the log, the outputs, the summary page and the changelog file.
3. The release is created or updated.

Because publishing is last, you still have the notes when it fails.

## Running a tag again

The release is updated and never duplicated:

| Part              | What happens                                          |
| ----------------- | ----------------------------------------------------- |
| Title and text    | Replaced                                              |
| Pre-release label | Set again from the tag or the `prerelease` input      |
| Draft             | Stays a draft with `draft: true`, published otherwise |
| Public release    | Stays public                                          |
| Uploaded files    | Kept                                                  |

Changes made to the title or text on GitHub are overwritten. Put your own text in `intro`, `outro` or the [highlights file](/docs/customisation/highlights).

## Long notes

GitHub allows 125000 characters in a release. Longer notes are cut at the end of a line, with a link to the full comparison and a warning in the log. The changelog file always gets the complete notes.

## Latest release

The action leaves it to GitHub to decide which release is marked as the latest. Drafts and pre-releases are never the latest.

## What is sent where

The action talks only to the API of the GitHub server it runs on. It sends no data to anyone else.
