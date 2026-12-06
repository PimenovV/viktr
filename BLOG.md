# Publishing a blog post

Posts are Markdown files. The GitHub Pages workflow rebuilds the site on every commit to `main`. You can do all of this in the GitHub website — no local tools required.

## English

1. Open the folder for the language you are writing in:
   - English: [`src/blog/en/`](src/blog/en/)
   - Czech: [`src/blog/cs/`](src/blog/cs/)
   - Russian: [`src/blog/ru/`](src/blog/ru/)
2. Click **Add file** → **Create new file**.
3. Name the file with a short slug and a `.md` extension, for example `my-post.md`.
   - The address will be `/viktr/en/blog/my-post/` (or `/cs/` / `/ru/`).
   - Do **not** start the filename with `_` — `_example-post.md` is only a template and is never published.
4. Paste the front matter at the top, then your article. You can copy [`src/blog/en/_example-post.md`](src/blog/en/_example-post.md) (or the CS/RU twin) and replace the text.

```md
---
title: Your title
date: 2026-12-05
description: One or two sentences for the index card and social previews.
tags:
  - optional
  - tags
cover: /assets/blog/my-photo.jpg
translationKey: optional-shared-id
draft: false
---

Your article in Markdown.
```

5. **Commit** the new file to `main`. GitHub Actions builds and deploys the site.

### Front matter

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | Shown on the post and the index card |
| `date` | yes | `YYYY-MM-DD`. Newest posts appear first |
| `description` | yes | Index card, RSS summary, Open Graph |
| `tags` | no | List of labels on the post |
| `cover` | no | Image path, e.g. `/assets/blog/photo.jpg` |
| `coverAlt` | no | Alt text for the cover |
| `translationKey` | no | Same value on translations so the language switcher links them |
| `draft` | no | `true` = not built. Omit it or set `false` to publish |

A post may exist in one language only. Each index lists only that language’s published posts. If a translation with the same `translationKey` exists, the language switcher on the post goes to it; otherwise it goes to that language’s blog index.

### Images

1. Open [`src/assets/blog/`](src/assets/blog/).
2. **Add file** → **Upload files**, choose the image, **Commit**.
3. In the post, write either:

```md
![Alt text](/assets/blog/my-photo.jpg)
```

or:

```njk
{% img "/assets/blog/my-photo.jpg", "Alt text" %}
```

The build adds the `/viktr/` prefix. Do not type `/viktr/` in the path.

Term pop-ups use the same `{% term %}` shortcode as the homepage. Definitions live in [`src/_data/terms.js`](src/_data/terms.js). In the post body:

```njk
{% term "tm" %}
{% term "cat", "CAT tool" %}
```

Add a new id in `terms.js` (EN, CS and RU) if the word is not there yet.

Set `cover: /assets/blog/my-photo.jpg` in the front matter if the same image should appear above the article and on the index card.

### Drafts

Keep `draft: true` while you edit. When you are ready, set `draft: false` (or delete the `draft` line) and commit.

---

## Česky

1. Otevřete složku jazyka:
   - angličtina: [`src/blog/en/`](src/blog/en/)
   - čeština: [`src/blog/cs/`](src/blog/cs/)
   - ruština: [`src/blog/ru/`](src/blog/ru/)
2. Klikněte na **Add file** → **Create new file**.
3. Soubor pojmenujte krátkým slugem a příponou `.md`, např. `muj-prispevek.md`.
   - Adresa bude `/viktr/cs/blog/muj-prispevek/` (nebo `/en/` / `/ru/`).
   - Název **nesmí** začínat `_` — `_example-post.md` je jen šablona a nikdy se neuveřejní.
4. Na začátek vložte front matter a pod něj článek. Můžete zkopírovat [`src/blog/cs/_example-post.md`](src/blog/cs/_example-post.md) a text nahradit.

```md
---
title: Nadpis
date: 2026-12-05
description: Jedna nebo dvě věty pro kartu na přehledu a náhledy na sítích.
tags:
  - volitelné
  - štítky
cover: /assets/blog/moje-foto.jpg
translationKey: volitelne-spolecne-id
draft: false
---

Článek v Markdownu.
```

5. Soubor uložte do větve `main` (tlačítko **Commit changes**). GitHub Actions web znovu sestaví a nasadí.

### Front matter

| Pole | Povinné | Poznámka |
| --- | --- | --- |
| `title` | ano | Na příspěvku i na kartě v přehledu |
| `date` | ano | `YYYY-MM-DD`. Nejnovější nahoře |
| `description` | ano | Karta, RSS, Open Graph |
| `tags` | ne | Štítky u článku |
| `cover` | ne | Cesta k obrázku, např. `/assets/blog/foto.jpg` |
| `coverAlt` | ne | Alternativní text obálky |
| `translationKey` | ne | Stejná hodnota u překladů, aby je jazykový přepínač propojil |
| `draft` | ne | `true` = příspěvek se nesestaví. Pro zveřejnění pole vynechte nebo nastavte `false` |

Příspěvek může existovat jen v jednom jazyce. Přehled blogu uvádí jen příspěvky v daném jazyce. Pokud má překlad stejný `translationKey`, odkáže na něj přepínač jazyka u příspěvku, jinak na přehled blogu v daném jazyce.

### Obrázky

1. Otevřete [`src/assets/blog/`](src/assets/blog/).
2. **Add file** → **Upload files**, vyberte obrázek, **Commit**.
3. V příspěvku napište:

```md
![Alternativní text](/assets/blog/moje-foto.jpg)
```

nebo:

```njk
{% img "/assets/blog/moje-foto.jpg", "Alternativní text" %}
```

Předponu `/viktr/` doplní sestavení samo, do cesty ji nepište.

Chcete-li stejný obrázek nad článkem i na kartě v přehledu, přidejte `cover: /assets/blog/moje-foto.jpg`.

Vysvětlivky termínů používají stejný shortcode `{% term %}` jako úvodní stránka. Definice jsou v [`src/_data/terms.js`](src/_data/terms.js). V těle příspěvku:

```njk
{% term "tm" %}
{% term "cat", "CAT nástroj" %}
```

Nové heslo přidejte do `terms.js` (EN, CS i RU), pokud tam ještě není.

### Rozpracované příspěvky (drafty)

Dokud text upravujete, nechte `draft: true`. Až bude hotový, nastavte `draft: false` (nebo řádek `draft` smažte) a změnu uložte (commit). Workflow GitHub Pages se po uložení spustí sám.
