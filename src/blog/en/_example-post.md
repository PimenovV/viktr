---
title: Example post (template — not published)
date: 2026-01-15
description: "Copy this file, rename it, set draft to false, and replace this text. This file is a template only."
tags:
  - example
  - template
cover: /assets/blog/example-cover.svg
coverAlt: Decorative cover for the example template
translationKey: example-post
draft: true
---

This file is a **template**, not a public post. Eleventy ignores filenames that start with `_`, and `draft: true` also keeps it out of the build.

## Heading two

A short paragraph with *emphasis*, **bold**, and a [link](https://www.11ty.dev/).

### Heading three

- Unordered item one
- Unordered item two
  - Nested item

1. First numbered step
2. Second numbered step

> A blockquote for a longer quoted remark, with enough text to wrap on a narrow article column.

| Term | Pair | Note |
| --- | --- | --- |
| SOP | EN→CS | Keep the abbreviation |
| drawing | CS→RU | Match the legend |

```text
Keep terminology consistent
across the whole file set.
```

Images in Markdown get the `/viktr/` prefix automatically:

![Example cover](/assets/blog/example-cover.svg)

Or use the `img` shortcode (same prefix, plus lazy-loading):

{% img "/assets/blog/example-cover.svg", "Example cover" %}
