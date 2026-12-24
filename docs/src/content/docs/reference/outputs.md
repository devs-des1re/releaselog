---
title: Outputs
description: Values that later steps can read.
order: 2
---

# Outputs

| Output         | Value                                         |
| -------------- | --------------------------------------------- |
| `notes`        | The finished release notes                    |
| `tag`          | The tag that was released                     |
| `previous-tag` | Start of the range, empty for a first release |
| `release-url`  | Link to the release, empty for a dry run      |

```yaml
- uses: devs-des1re/releaselog@v1
  id: release
- run: echo "Published $URL"
  env:
    URL: ${{ steps.release.outputs.release-url }}
```

`notes`, `tag` and `previous-tag` are set before publishing. If publishing fails, a later step with `if: always()` can still read them.
