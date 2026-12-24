---
title: Branches and pre-releases
description: Release stable and pre-release versions, each from its own branch.
order: 2
---

# Branches and pre-releases

| Release     | Example tag     | Must be on | Change it with |
| ----------- | --------------- | ---------- | -------------- |
| Stable      | `v1.1.0`        | `main`     | `main-branch`  |
| Pre-release | `v1.1.0-beta.1` | `dev`      | `dev-branch`   |

A version followed by a hyphen and a name is a pre-release, such as `v1.1.0-alpha.1` or `v2.0.0-rc.1`. It is marked as a pre-release on GitHub.

The check protects you from releasing the wrong commit. If the tag is not on its branch, the action stops before it publishes anything.

## One branch for everything

There is nothing to set up. If your repository has no `dev` branch, pre-releases are not checked and you can tag them on any branch. The same is true for stable releases without a `main` branch.

If you have a `dev` branch but tag pre-releases on `main`, name that branch:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    dev-branch: main
```

## Other branch names

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    main-branch: stable
    dev-branch: next
```

A branch you name must exist. The action fails if it does not, so a typing mistake cannot turn off the check.

## Release from two branches

:::steps
::step Release a pre-release from dev
Push the branch and the tag together.
::step Merge dev into main
Use a merge commit or a fast-forward. After a squash, the tags on `dev` are not in the history of `main`.
::step Release the stable version from main
Again, push the branch and the tag together.
::step Merge main back into dev
The next pre-release then starts from the new stable version.
:::

As commands:

```bash
git switch dev
git tag v1.1.0-beta.1
git push origin dev v1.1.0-beta.1

git switch main
git merge dev
git tag v1.1.0
git push origin main v1.1.0

git switch dev
git merge main
git push origin dev
```

## What each release covers

- **A stable release** covers everything since the last stable version. `v1.1.0` starts at `v1.0.0`, not at `v1.1.0-rc.1`, so readers see the whole update.
- **A pre-release** covers everything since the last version of any kind. `v1.1.0-beta.2` starts at `v1.1.0-beta.1`.

## Mark a release yourself

The tag decides whether a release is marked as a pre-release. Set `prerelease` to `true` or `false` to decide it yourself:

```yaml
- uses: devs-des1re/releaselog@v1
  with:
    prerelease: true
```

This changes only the label on GitHub. The branch and the range still follow the tag.
