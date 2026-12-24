---
title: Contributors
description: How authors are found, counted and welcomed.
order: 4
---

# Contributors

The default notes list everyone who has a commit in the release, sorted by their number of commits:

```md
### Authors

- @devs-des1re (4 commits)
- @octocat (1 commit)
```

On GitHub, each `@login` links to the account.

## How accounts are found

1. A GitHub noreply address, such as `583231+octocat@users.noreply.github.com`, contains the account name.
2. For any other address, the action asks GitHub which account the commit belongs to.
3. If there is no known account, the plain name from the commit is shown.

Several emails that belong to one account are counted together. If a name shows up without an `@`, that person can add the email to their GitHub account.

If GitHub does not answer or the rate limit is reached, the log shows a warning, names are used instead and the release continues.

## Welcome new contributors

Add `{new_contributors}` to your template:

```yaml title=".releaselog.yml"
template: |
  ## Changelog

  {changes}

  {contributors}

  {new_contributors}

  {diff}
```

```md
### New Contributors

- @octocat made their first contribution
```

Someone is new when they have no commits before the previous version, under any of their known emails. The list is left out when nobody is new, and on a first release, where everyone would be.

## Change or remove the list

| To                           | Do this                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| Remove it                    | Leave `{contributors}` out of the `template`                 |
| Rename the heading           | Change `formats.contributors`                                |
| Hide the number of commits   | Set `formats.contributor` to `"- {author}"`                  |
| Show the author on each line | Use `{author}` in `formats.commit`                           |
| Leave out bots               | Set `exclude.bots` to `true`, which also hides their commits |
