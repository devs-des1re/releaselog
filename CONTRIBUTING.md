# Contributing

Bug reports, ideas and pull requests are welcome. Please open an issue before starting a large change or adding an input or option, so the approach can be agreed first.

For security problems, follow the [security policy](SECURITY.md) instead of opening an issue.

## Setup

You need Node 24 or newer and Git.

```sh
git clone https://github.com/devs-des1re/releaselog.git
cd releaselog
npm ci
```

## Checks

CI runs these on every push and pull request:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

Use `npm run format` to fix formatting.

## The bundle

GitHub runs actions without a build step, so the bundled output in `dist/` is committed. Never edit it by hand. Run `npm run build` after changing the source or a dependency and commit the result. CI fails when the bundle does not match the source.

## Pull requests

- Branch from `main` and open the pull request against `main`. `dev` is only used for pre-releases.
- Start every bug fix with a test that fails without it.
- Test Git behaviour against real temporary repositories and GitHub calls with a fake client. Tests must not use the network.
- Follow [Conventional Commits](https://www.conventionalcommits.org), for example `fix: keep accented names intact`.
- Update the documentation in `docs/`, and the README where it applies, when inputs, outputs or behaviour change.
