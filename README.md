# يجعلو عامر | Yeg3alo 3amer

Landing page for an oriental grill and Egyptian food restaurant on Haram Street, Giza.
Arabic first (RTL) with a full English version (LTR), light and dark themes, and a
filterable menu built from a single content file.

All business data (address, phone, WhatsApp, email, rating, review count, menu prices
and offers) is demo data supplied with the project brief.

## Stack

- Plain HTML, CSS and ES modules. No framework, no bundler, no build step, no runtime
  dependencies, so there is nothing to install and nothing that can fail to compile.
- Google Fonts: **Alexandria** for display type, **Cairo** for body text.
- All motion is CSS plus one `IntersectionObserver`; the page respects
  `prefers-reduced-motion`.

## Structure

```
.
├── index.html                 # the page: semantic sections + JSON-LD Restaurant schema
├── assets/
│   ├── css/
│   │   ├── tokens.css         # colours, type scale, spacing, motion, dark-theme overrides
│   │   ├── base.css           # reset, typography, layout primitives, accessibility helpers
│   │   ├── components.css     # buttons, header, nav, tabs, cards, badges
│   │   └── sections.css       # one block per page section
│   ├── js/
│   │   ├── data.js            # content model: menu, featured dishes, offers, reviews, hours
│   │   ├── i18n.js            # AR/EN dictionary, RTL/LTR switching, saved language
│   │   ├── theme.js           # dark/light theme with saved preference
│   │   ├── nav.js             # sticky header, mobile drawer, active section, back to top
│   │   ├── menu.js            # menu tabs, dish rows, category filtering
│   │   ├── hours.js           # opening-hours logic (no DOM, unit-tested)
│   │   ├── components.js      # featured dishes, offers, reviews, hours badge
│   │   ├── reveal.js          # scroll reveal
│   │   └── main.js            # entry point that wires the modules
│   └── img/                   # hero, dish photos, restaurant interior, favicon
├── tests/
│   └── hours.test.mjs         # opening-hours unit tests (node tests/hours.test.mjs)
├── robots.txt
└── sitemap.xml
```

## Run locally

Any static server works, because the page uses ES modules (opening `index.html`
straight from disk will not load the modules):

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

or `npx serve .`

## Tests

```bash
node tests/hours.test.mjs
```

Covers the opening minute, the closing minute, the minute before and after
midnight, the Friday 14:00–02:00 window, and the Cairo weekday for fixed UTC
instants in both winter (UTC+2) and summer DST (UTC+3).

## Build

There is no build step. The folder is the deliverable.

## Deploy

The site is plain static files, so any static host works: GitHub Pages, Cloudflare
Pages, Netlify, Vercel. For GitHub Pages: push the folder to a repository, then set
Settings → Pages → Deploy from a branch → `main` / root. `.nojekyll` is included so
GitHub serves the `assets` folder untouched.

## Editing content

Everything a restaurant owner would change lives in `assets/js/data.js`:

- `CONTACT` — phone, WhatsApp number, email, address, rating and review count.
- `DISHES` — one object per dish: `category`, `price`, Arabic and English name and description.
- `CATEGORIES` — menu sections, in display order.
- `FEATURED`, `OFFERS`, `REVIEWS`, `HOURS` — the remaining content blocks.

Text that lives in the page itself (headings, paragraphs, labels, aria labels) is in
`assets/js/i18n.js`, in both languages under the same key. Add a key to both `ar` and
`en` and reference it with `data-i18n="key"`, `data-i18n-html="key"` or
`data-i18n-attr="attribute:key"`.

## Language and theme

- Arabic is the default. `?lang=en` opens the English version, and the toggle saves the
  choice in `localStorage` (`y3a-lang`), so it survives a reload.
- `<html lang>` and `<html dir>` are switched together, so layout, icons and spacing flip
  with the language instead of being mirrored by hand.
- The theme follows the operating system on first visit, then remembers the visitor's
  choice (`y3a-theme`). It is applied before first paint to avoid a flash.

## Accessibility

Skip link, landmark regions, one `h1`, labelled sections, `aria-pressed` on toggles,
`aria-expanded` plus a focus trap in the mobile drawer, visible `:focus-visible` rings,
descriptive image `alt` text, and reduced-motion support.

## Contact details in the page

Phone and WhatsApp are `01012345678`, email `info@yeg3alo3amer.com`, address
شارع الهرم، الجيزة. The map button opens a Google Maps search for the street, so no API
key or third-party embed is needed.
