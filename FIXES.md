# Deutsch — fix report

Date: 2026-12-13
Scope: whole site (`index.html`, `Thema/`, `Vokabular/`, `Pattern/`, `404.html`, `server.py`, `sw.js`)
Method: every CSS change was measured in a headless browser — 5 pages x 2 themes
(light/dark) x 3 widths (1440, 820, 390) = 30 full-page renders. Each render was
compared pixel by pixel and with the computed style of every element.

---

## 1. CSS: 3,914 `!important` declarations removed (now 0)

**Problem.** The sheets fought each other. A newer sheet could only win by
forcing every value, so the cascade no longer described the design: the live
page often showed a *different* rule than the last author wrote.

**Change.** All `!important` tokens were removed from 36 CSS files. Where two
rules still needed a fixed order, the winning rule now has a stronger selector.
Nothing was reordered and no page file was restructured.

Specific repairs, all in `assets/css/type-system.css` and
`Pattern/css/11-thema-alignment.css`:

| Place | Before | After |
|---|---|---|
| Pattern branch cards, badges, tip lines, inner cards, rule headings | won by force | `body .main .badge`, `body.light .main .tip-line`, … (outranks Pattern's `.blue .badge`) |
| Pattern level bar | panel drawn, then hidden by force | one `html body .top-area` reset; dead panel rules removed |
| Pattern chapter heading `.grammar-title` | line-height forced to 1.22 | 1.22 written on the rule |
| Pattern card shadow | forced off in both themes | off in dark only; light keeps its soft shadow |
| Thema welcome heading | 38 px by force, last sheet said 28 px | the clamp the page always showed, written once |

**Result.** 827 pixels differ across all 30 renders (the measurement noise floor
is about 211). No page lost height, no text changed colour in a way the contrast
test can see. Comments that described the old forcing were rewritten.

**Visual differences that remain, and why:**

- Vokabular dark tables: text colour moves from the `248` family to the `245`
  family (about 1 %). The page's own type sheet now wins. The contrast test shows
  no change.
- Light-mode footer: opacity 43 % → 72 %. Easier to read on white.
- Theme button: `min-width` 0 → 44 px touch target. No visible change.

## 2. Security: the write endpoint is no longer open

**Problem.** `POST /api/magazine` answered `200` to any site, and every response
carried `Access-Control-Allow-Origin: *`. Anyone could start a paid generation
from another domain.

**Change** (`server.py`):

- `ALLOWED_ORIGIN` defaults to empty. Empty now means "own host only", not `*`.
- A new `request_origin()` returns the caller's Origin only when it is allowed.
  The CORS header is sent only for that origin, plus `Vary: Origin`.
- `OPTIONS` preflight returns `403` to a foreign origin.
- `POST /api/magazine` needs an Origin header *and* an allowed origin. A script
  that sends no Origin is refused too.

**Checked locally:** foreign origin `403`, no origin `403`, `GET /api/config`
`200`, `GET /gibtsnicht` `404` (styled 404 page).

**Still open:** a client that sends a matching Origin header can still start a
write. A shared token is the real fix.

## 3. Content

- `schriben` → `schreiben`. 62 occurrences in 4 files, including the
  `data-level` value and the `levelMeta` key. The writing panel behaves exactly
  as before (checked side by side with the old build).
- "Adjective Conjugation" → **"Adjective Declension"**. Adjectives do not
  conjugate; they decline. Changed in `Pattern/index.html`,
  `Pattern/js/core/state.js`, `Pattern/js/data/topics.js`.

## 4. Search engines and link previews

- canonical, `og:url`, `sitemap.xml` and `robots.txt` now name
  `https://deutsch-eight-eta.vercel.app` instead of the old GitHub Pages copy.
- New `assets/images/og-cover.png` (1200x630) built from the site wordmark.
- Every page now has `og:image`, `og:image:width`, `og:image:height`,
  `og:image:alt` and `twitter:image`; `twitter:card` is `summary_large_image`.

## 5. Offline cache

- `sw.js` returned `undefined` when a non-page request failed offline. It now
  returns a real `503` response.
- Cache name `deutsch-v48` → `deutsch-v49`, and every asset URL uses
  `?v=20261213a`, so returning visitors get the new CSS instead of the old one.

---

## How each change was checked

1. Screenshot and computed-style diff of 30 renders, before vs. after.
2. Contrast audit (WCAG ratio) of the same 30 renders: 0 new low-contrast
   elements, 0 worse, 1 fixed.
3. `python -m py_compile server.py`, `node --check` on every changed script.
4. Browser run: 0 console errors; Schreiben panel, Pattern pills and Vokabular
   all behave as before.
5. Local HTTP: all pages `200`, missing path `404`, API rules as listed above.

## 6. CSS structure for future work

- `CSS-GUIDE.md` is the new reference: the one rule (no `!important`), how to
  change a value, how to win a conflict with weight instead of force, the load
  order of every page, and which sheet owns which part.
- Every one of the 39 CSS files now starts with a header: the file path, what it
  owns, and what to change there.
- Six sheets were single lines of up to 14,900 characters. All 39 sheets are
  now one declaration per line, two-space indent, long selector lists split.
  The formatter proves it changed no token.
- `tools/csscheck.py` fails the build if `!important` comes back, if a file loses
  its header, or if a line passes 320 characters.
- `tools/cssfmt.py` re-indents a sheet and proves the token stream is unchanged.

## 7. Magazin reads aloud, and the picture tells the truth

**The gap.** Verstehen and Lesen read a text aloud: click the heading, the text
is spoken and the word being spoken is highlighted; click one word, only that
word is spoken. The Magazin article had none of it — its markup was plain
paragraphs, and the universal word handler only listened inside `.cafe-reading`
and `.lesson-reader`, so a click in the Magazin did nothing.

**What changed.**

- `Thema/js/core/audio.js`: `.mz-head` is now a reading heading.
  `headingContentRoot()` maps it to the article's `.mz-text`, so the body is read
  and nothing else — not the kicker, not the dek, not the pull quote (it repeats
  a body sentence), not the source list. `.mz-pull` and `.mz-kicker` are now on
  the exclude list for the same reason.
- `Thema/js/app.js`: `.mz-text` is now a speakable area, and `.mz-head` / `.mz-pull`
  are excluded from the single-word handler, so the heading keeps its own job.
- `Thema/js/magazin.js`: the headline is a real button (`role="button"`,
  `tabindex="0"`, `title="Ganzen Text anhören"`).
- `Thema/css/09-magazin.css`: the pointer cursor and a visible focus ring. The
  highlight colours stay in `08-dark-mode.css` (`::highlight(tts-word)`).
- `Thema/js/core/state.js`: `focusDetail()` gives the headline a tab stop.

**The picture.** The image was the lead source's `og:image`, but its alt text was
empty, so the caption under it repeated the headline. Now:

- `_image_caption()` reads `og:image:alt`, else the `<figcaption>` of the
  `<figure>` that holds that image, else the `<img alt>`.
- The `alt` text describes the photo; the visible caption is a credit
  («Foto: Aeon»), the way a paper prints it. The headline is never repeated.
- `build_context()` orders the sources by length, so the fullest story — the one
  the text opens with — also supplies the picture.

**Checks.** Locally, with a real edition generated through the model:

- click the headline → speech starts, `::highlight(tts-word)` holds one range;
- click a word in paragraph two → that word is spoken and marked
  `::highlight(tts-selected)`;
- Verstehen A1 still reads a story heading (regression) — one utterance and a
  highlight range;
- light theme, 390px wide: headline 48px, no sideways scroll, reading works;
- 0 console errors, 0 page errors.

## 8. Why the live page ignored the new script, and why every photo looked alike

**The script that never arrived.** `sw.js` answered every GET from the cache
first (`return cached || network`). A visitor who had opened the site before the
deploy kept the old HTML *and* the old `app.js` / `audio.js`, so the Magazin
heading did nothing — the code that reads it was never loaded. The `?v=` tag did
not help, because the HTML that names it came from the same cache.

Now pages, stylesheets and scripts are **network first**: online, the deployed
file always wins, and the cache is only the offline copy. Images and fonts stay
cache first. JSON is not cached at all. Cache name: `deutsch-v51`.

One reload is still needed on a device that already has the old worker. After
that the worker updates itself.

**The same photo.** `pick_piece_image()` now chooses the source whose words,
names and numbers the written piece actually shares — numbers and names match
across German and English, so `Hatschepsut`, `28`, `195` lead to the source the
text talks about. An own page photo beats a bare feed image, and a photo already
used by another desk today is skipped. `PIECE_VERSION` is 5, so yesterday's
cached editions are written again.

Proof with a real Technik edition: the text is about DeepMind's AlphaFold, and
the chosen picture is the AlphaFold image, captioned by the source itself.

**One more cut.** The reader split `Am 10. Dezember …` into `Am 10.` and the
rest, because a number and a full stop looked like the end of a sentence.
`NUM_DOT_RE` now keeps an ordinal or a date inside its sentence.

## Open items (not changed)

- Interface language is mixed: home buttons "Start Learning" / "Instructions",
  English Pattern pills beside German text.
- Body and label text is 13–14 px in places.
- Hero wordmark uses the system font, not the site font.
- `design-system.css` is one long line; the Pattern page loads 14 override
  sheets that could be merged.
- 69 images on the Thema page are hotlinked from other sites.
