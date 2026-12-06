# Viktor Pimenov — technical translation

A small static site for freelance technical translation services. It is fully available in **English**, **Czech** and **Russian**, with separate URLs:

- `/viktr/en/` default
- `/viktr/cs/`
- `/viktr/ru/`

The site is built with [Eleventy](https://www.11ty.dev/) and is meant to be hosted as a **GitHub project site**:

- Repository: [`PimenovV/viktr`](https://github.com/PimenovV/viktr)
- Live URL: [https://pimenovv.github.io/viktr/](https://pimenovv.github.io/viktr/) (path prefix `/viktr/`)

There is no backend. The contact form opens a `mailto:` draft unless you plug in Formspree.

## Preview locally

You need Node.js 18 or newer.

```bash
npm install
npm start
```

Open [http://127.0.0.1:43123/viktr/en/](http://127.0.0.1:43123/viktr/en/). The language switcher in the header jumps between `/viktr/en/`, `/viktr/cs/` and `/viktr/ru/`.

A production build writes to `_site/` with path prefix `/viktr/` and canonical URL `https://pimenovv.github.io/viktr`:

```bash
npm run build
```

If you ever need to preview a different subpath instead:

```bash
PATH_PREFIX=/some-repo/ npm start
```

## How to edit text

Copy is **not** hard-coded in the HTML. Change the language files, then rebuild (or leave `npm start` running — it reloads).

| What | File |
| --- | --- |
| English copy | `src/_data/copy/en.json` |
| Czech copy | `src/_data/copy/cs.json` |
| Russian copy | `src/_data/copy/ru.json` |
| Language pairs (all languages) | `src/_data/pairs.json` |
| Translation process steps | `src/_data/process.json` |
| Term pop-ups (glossary) | `src/_data/terms.js` |
| Portfolio / example cases | `src/_data/portfolio.json` |
| Specialisations (fields + document-type tags) | `src/_data/specializations.json` |
| Email, LinkedIn, ProZ, photo, Formspree, CV, **theme** | `src/_data/site.js` |
| Layout / section order | `src/_includes/page.njk` |
| Shared layout CSS | `src/assets/css/style.css` |
| Visual themes | `src/assets/css/themes/*.css` |
| Blog posts (how to publish) | [`BLOG.md`](BLOG.md) — Markdown in `src/blog/en/`, `src/blog/cs/`, `src/blog/ru/` |

When you add a sentence in one language, add it in the other two files as well, using the same JSON keys. Language pairs are the exception: edit `pairs.json` once. Each pair has `code` plus `left` / `right` labels for `en`, `cs` and `ru`.

### Term pop-ups

Client-facing explanations for TM, CAT tools, file formats and similar sit in `src/_data/terms.js`. Each entry needs `title`, `aliases` and `definition` in `en`, `cs` and `ru`. Running copy is marked automatically (first hit in a section). To mark a word yourself in a template or blog post:

```njk
{% term "tm" %}
{% term "tm", "translation memory" %}
```

Set `auto: false` on an entry if it should only appear where you call `{% term %}` (for example Process “You get” chips). File-format badges in Process are a selector under the row, not pop-ups. Pop-ups are rendered in a document-level layer (Popover API / `position: fixed`) so cards with `transform` or `overflow` cannot clip or offset them. Rebuild, or leave `npm start` running.

### Add or edit a Work examples item

Each case in `src/_data/portfolio.json` is one button in the Work examples (`#work`) list. Copy the nearest existing object in `cases` and set:

| Field | What it is |
| --- | --- |
| `id` | URL hash slug, unique, lowercase. The panel is `#work-<id>` (e.g. `tyre-sops` → `#work-tyre-sops`). |
| `industry` | Short field label on the button (`en` / `cs` / `ru`). |
| `pair` | Language pair as shown, e.g. `CS → UK` or `EN/CS → RU/UK`. Never use a “by brief” placeholder. |
| `service` | `Translation`, `Review`, `LQA`, or similar. |
| `title` | Detail heading. |
| `description` | One or two short sentences. |
| `challenges` | Two to four short bullets, each with `en` / `cs` / `ru`. |
| `client` | Localized name. Leave empty unless the client may be named. |
| `clientAllowed` | `true` only with written permission to show the name. Otherwise the page shows a “Client under NDA” line and hides `client`. |
| `sample` | Optional path such as `assets/samples/excerpt.pdf`. Omit or leave `""` for no link. |
| `specializations` | Array of specialisation `id`s from `specializations.json` (e.g. `mechanical`). Empty if none. |
| `docTypes` | Array of shared tag ids from `specializations.json` → `tags` (e.g. `sops`, `manuals`). |

Keep EN British, Czech with a non-breaking space after one-letter prepositions (`v`, `s`, `z`, `k`, `o`, `u`, `i`, `a`), Russian with a non-breaking space before em dashes. Do not invent clients, volumes or extra facts. The first case in the array is selected by default.

Specialisation cards live in `src/_data/specializations.json`. Each item has `id`, localized `title` / `why`, and `docTypes` drawn from the shared `tags` vocabulary in that file. Work cases point at those ids; a card with no matching case hides its Work examples row.

```json
{
  "code": "EN↔PL",
  "left": { "en": "English", "cs": "angličtina", "ru": "английский" },
  "right": { "en": "Polish", "cs": "polština", "ru": "польский" }
}
```

## Placeholders to fill in before going live

All of these are marked `TODO` in the source. Search the repo for `TODO` if you want a checklist.

1. **Portrait** — add `src/assets/img/portrait.jpg` (or `.webp` / `.png`), then set `portrait: "assets/img/portrait.jpg"` in `site.js`. A 4:5 photograph around 800×1000 px works well.
2. **LinkedIn** — already set to [https://www.linkedin.com/in/viktrpi/](https://www.linkedin.com/in/viktrpi/).
3. **ProZ** — `site.js` → `proz` (full URL).
4. **Rates** — the Rates block in `src/_data/copy/en.json`, `cs.json` and `ru.json` (`rates.body`).
5. **Live URL** — already defaults to `https://pimenovv.github.io/viktr`. GitHub Actions also sets `SITE_URL` from Pages. Override only if you add a custom domain and want that hostname in canonical / Open Graph tags during local builds.
6. **Contact form** — [Web3Forms](https://web3forms.com/) is live (`form.provider: "web3forms"` in `src/_data/site.js`). Messages go to `pimenov@protonmail.com`. The access key is public by design (it is in the page). To switch to Formspree, set `provider: "formspree"` and `endpoint`.
7. **Open Graph image (optional)** — replace `src/assets/img/og-image.png` with a 1200×630 image.
8. **Portfolio sample PDFs** — put NDA-safe files in `src/assets/samples/` and set `sample` on a case in `src/_data/portfolio.json`.
9. **CV PDFs (optional)** — add `src/assets/cv/Viktor-Pimenov-CV-en.pdf` (and `-cs`, `-ru`), then set `CV_ENABLED` / `cv` to `true` in `src/_data/site.js`. The button stays hidden until both the flag is on and that language’s file exists.

**Email** is `pimenov@protonmail.com`. The contact form sends through Web3Forms (no mail app). A plain mailto link stays next to the form and in the footer, with the site address and LinkedIn.

Until those are filled, the site still builds and the placeholders stay visible on purpose.

## Visual themes

The live default is **`indigo`**: light mode is the indigo studio look (A), dark mode is the near-black teal glass look (B). The browser/OS `prefers-color-scheme` setting switches them. There is no on-page toggle.

To lock a single look instead, set `theme` in `src/_data/site.js` or build with `THEME=…`:

| Key | Direction |
| --- | --- |
| `indigo` | **Default.** A in light, B in dark, via `prefers-color-scheme` |
| `dark` | B only — near-black, teal/neon, glass cards |
| `editorial` | C — warm paper, large serif headings, earth accent |
| `blueprint` | D — grid, IBM Plex / mono, cyan technical drawing |
| `gradient` | E — violet–pink gradient hero, Manrope, playful but professional |

2. Rebuild:

```bash
THEME=dark npm start
# or
THEME=editorial npm run build
```

GitHub Actions uses the default in `site.js` unless you add `THEME` to the workflow env.

## Deploy on GitHub Pages (project site)

The workflow in `.github/workflows/pages.yml` builds the site on every push to `main` and publishes it with GitHub Pages. Defaults are a **project site** served under `/viktr/`:

- `PATH_PREFIX=/viktr/`
- `SITE_URL=https://pimenovv.github.io/viktr`

`actions/configure-pages` still runs, so a later custom domain is picked up automatically.

### 1. Enable Pages from GitHub Actions

1. On GitHub, open [`PimenovV/viktr`](https://github.com/PimenovV/viktr).
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Open the **Actions** tab. The **Deploy to GitHub Pages** workflow runs on the push to `main`. If it has not started, open the workflow and click **Run workflow**.
5. The first run may ask you to approve the `github-pages` environment (**Settings → Environments**). Approve it.
6. When the workflow is green, the site is at:

```text
https://pimenovv.github.io/viktr/
```

That address redirects to `/viktr/en/`. Czech is `/viktr/cs/`, Russian is `/viktr/ru/`.

A `.nojekyll` file is included in the published output so GitHub does not run Jekyll over the built files.

### 2. Optional custom domain

1. In **Settings → Pages → Custom domain**, enter `www.your-domain.com` (or the apex).
2. At your DNS provider, add the records GitHub shows (usually `CNAME` for `www`, or `A`/`ALIAS` for the apex).
3. Wait for DNS, then tick **Enforce HTTPS** once the certificate is ready.
4. Push a commit (or re-run the workflow). `actions/configure-pages` will keep the site URL in sync.

You can also add a `CNAME` file at `src/CNAME` containing only your domain, and passthrough-copy it in `eleventy.config.js`. The Settings UI method is enough for most people.

If you attach a custom domain, GitHub typically serves the project at the domain root. Override `PATH_PREFIX=/` and `SITE_URL=https://www.your-domain.com` (in `src/_data/site.js` and the workflow fallbacks) so links stay correct.

### If something 404s after deploy

- Confirm **Settings → Pages → Source** is **GitHub Actions**, not “Deploy from a branch”.
- Wait a minute; the first Pages provision can lag behind a green workflow.
- Open the built site at `https://pimenovv.github.io/viktr/en/` directly. The homepage `/viktr/` is only a redirect.

## Contact form (Web3Forms)

The form `POST`s JSON via `fetch` to `https://api.web3forms.com/submit` (no page reload). Fields: `access_key`, `name`, `email`, `message`, `subject` (`Website inquiry (EN/CS/RU) from <name>`), `from_name` (`pimenov website`), and a `botcheck` honeypot. Delivery is `pimenov@protonmail.com`. If the request fails, the page shows an error and the mailto link next to the form.

To use Formspree instead, set `form.provider` to `"formspree"` and `form.endpoint` to `https://formspree.io/f/xxxxxxxx`.

## Project layout

```text
eleventy.config.js          Base path + Eleventy settings (default prefix /viktr/)
src/_data/site.js           Placeholders and https://pimenovv.github.io/viktr
src/_data/pairs.json        Language pairs
src/_data/copy/             EN / CS / RU prose
src/_includes/page.njk      One-page layout
src/en/, src/cs/, src/ru/   Language routes
src/assets/                 CSS, JS, images
.github/workflows/pages.yml GitHub Pages deploy
```
