---
title: Ukázkový příspěvek (šablona — neuveřejněno)
date: 2026-01-15
description: "Soubor zkopírujte, přejmenujte, nastavte draft na false a text nahraďte. Toto je jen šablona."
tags:
  - example
  - template
cover: /assets/blog/example-cover.svg
coverAlt: Dekorativní obálka ukázkové šablony
translationKey: example-post
draft: true
---

Tento soubor je **šablona**, ne veřejný příspěvek. Eleventy ignoruje názvy začínající `_` a `draft: true` ho z buildu také vynechá.

## Nadpis druhé úrovně

Krátký odstavec s *kurzívou*, **tučným písmem** a [odkazem](https://www.11ty.dev/).

### Nadpis třetí úrovně

- Položka seznamu
- Další položka
  - Vnořená položka

1. První krok
2. Druhý krok

> Citace delší poznámky, aby bylo vidět zalamování v úzkém sloupci článku.

| Termín | Pár | Poznámka |
| --- | --- | --- |
| SOP | EN→CS | Zkratku ponechte |
| výkres | CS→RU | Sjednoťte legendu |

```text
Terminologii držte jednotnou
v celé sadě souborů.
```

Obrázky v Markdownu dostanou předponu `/viktr/` automaticky:

![Ukázková obálka](/assets/blog/example-cover.svg)

Nebo shortcode `img` (stejná předpona a lazy-loading):

{% img "/assets/blog/example-cover.svg", "Ukázková obálka" %}
