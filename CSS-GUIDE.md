# CSS guide

How the styles of this site are organised, and how to change them.

---

## The one rule

**Never write `!important`.** Not for a fix, not for a quick test.

`!important` hides a conflict instead of solving it. The next person cannot tell
which value is real, and the design slowly stops matching the code. The site had
3,914 of them; they are all gone and they must not come back.

To change a value: edit the rule that already sets it. If two rules fight, see
[How to win a conflict](#how-to-win-a-conflict).

**Check yourself:** `python tools/csscheck.py` stops on `!important`, on a
missing file header, and on a line longer than 320 characters.

## How to change a design value

1. **Find the owner.** Look in the table below, or search your editor for the
   selector or the value, for example `.branch-title` or
   `rgba(255,255,255,.085)`.
2. **Edit that rule in place.** Change the number, do not add a second rule with
   the new number. One property has one home.
3. **Look at the page.** Open the page locally, check both themes and the phone
   width. `python server.py` then `http://127.0.0.1:8765`.
4. **Run the check.** `python tools/csscheck.py` must print `problems: 0`.
5. **Bump the cache tag** if the change must reach returning visitors: raise
   `?v=` on the stylesheet links, and raise `CACHE` in `sw.js`.

## How to win a conflict

Order first, then weight. Both are visible in the file you are editing.

- **Same weight, later file wins.** `type-system.css` loads last on every page,
  so it wins a tie. That is why it owns typography.
- **More weight wins regardless of order.** Weight is the selector, not a flag:

  | Selector | Weight (id, class, tag) |
  |---|---|---|
  | `.badge` | 0,1,0 |
  | `.blue .badge` | 0,2,0 |
  | `body .main .badge` | 0,2,1 |
  | `body.light .main .badge` | 0,3,1 |
  | `#detail h2` | 1,0,1 |

  So `body .main .badge` beats `.blue .badge` without any flag. Prefer naming the
  real parent (`body .main …`) over repeating a class.
- **Never** reach for `!important` when a selector can say the same thing.
- If you need the same value twice, the older rule is probably dead. Delete it.

## Page load order

`type-system.css` is last everywhere. On the Vokabular and Pattern pages the
shared sheets are loaded after the page's own layers.

**Home (`/`)**
`fonts` → `home` → `global` → `type-system`

**404**
`fonts` → `global` → `type-system`

**Thema (`/Thema/`)**
`fonts` → `01-base` → `02-glass` → `03-bright-mode` → `04-polish` →
`05-content-fixes` → `06-books` → `07-artwork` → `08-dark-mode` → `global` →
`side-menu` → `11-reading-type` → `mobile-design` → `09-magazin` → `type-system`

**Vokabular (`/Vokabular/`)**
`fonts` → `design-system` → `tables` → `desktop` → `components` → `typography` →
`practice` → `phone` → `ios` → `global` → `side-menu` → `mobile-design` →
`type-system`

**Pattern (`/Pattern/`)**
`fonts` → `design-system` → `01-base` … `14-help-and-dark` → `global` →
`side-menu` → `mobile-design` → `type-system`

## Who owns what

| File | Owns | Change here for |
|---|---|---|
| `assets/css/fonts.css` | `@font-face` and the font files | a new font, a font weight |
| `assets/css/design-system.css` | shared tokens, reset, tables, cards | shared colours, table and card defaults |
| `assets/css/global.css` | the top navigation, the level bar position, the footer | nav bar, wordmark, nav links, footer |
| `assets/css/type-system.css` | all type: reading, interface, editorial | font family, size, line height, tracking |
| `assets/css/side-menu.css` | the topic sidebar | sidebar width, sticky offset, topic buttons |
| `assets/css/mobile-menu.css` | the phone topic sheet | the topic sheet on phones |
| `assets/css/mobile-design.css` | phone and tablet rules for shared parts | narrow widths of shared chrome |
| `assets/css/home.css` | the home page | hero wordmark, description, buttons, footer |
| `Thema/css/01-base.css` | Thema tokens, reset, base layout | Thema colours, base spacing |
| `Thema/css/02-glass.css` | Thema hero and page background | hero type, background gradients |
| `Thema/css/03-bright-mode.css` | Thema light theme for hero and top bar | light hero colours |
| `Thema/css/04-polish.css` | Thema level bar, translation section | level bar, translation cards |
| `Thema/css/05-content-fixes.css` | Schreiben guide and exam boxes | writing-task layout |
| `Thema/css/06-books.css` | the Rote Wolf book reader | book pages, illustration, credits |
| `Thema/css/07-artwork.css` | story and chapter artwork | image frames, sizes, credit lines |
| `Thema/css/08-dark-mode.css` | Thema dark theme, read-aloud highlight | dark colours, TTS highlight |
| `Thema/css/09-magazin.css` | the Magazin view | magazine article layout |
| `Thema/css/11-reading-type.css` | reading type in Lesen, Verstehen and books | reading size and measure |
| `Vokabular/css/components.css` | lesson reader, translation box, search panel | lesson text, translation card |
| `Vokabular/css/desktop.css` | wide top bar, bank table | wide layout, table columns |
| `Vokabular/css/ios.css` | base type, iOS scroll and tap feel | base font, scroll behaviour |
| `Vokabular/css/tables.css` | verb pattern tables | verb rows, example columns |
| `Vokabular/css/typography.css` | entry colours and sizes in tables | term, meaning, translation colours |
| `Vokabular/css/practice.css` | the practice card and score | practice card, answer states |
| `Vokabular/css/phone.css` | phone layout for Vokabular | everything narrow on this page |
| `Pattern/css/01-base.css` … `14-help-and-dark.css` | layers of the Pattern page, in load order | see the header of each file |

Each file starts with a header that names the file, says what it owns, and what
to change there. Read the header before you scroll.

## Why `NN-` layers exist

The Thema and Pattern pages were built in passes: a base, then a theme, then
polish, then fixes. A later layer was meant to refine an earlier one. Today the
last sheet still wins a tie, so **the layer number is the order, not the
importance**. When you touch a layer, check the layers above it — they can
already set the same property.

The long-term plan is to merge one page's layers into one sheet with sections.
Do not do that and a design change in the same commit.

## Formatting

Every sheet uses the same shape: one declaration per line, two-space indent,
block comments as section headers. `python tools/cssfmt.py <file.css>` rewrites a
file to that shape and proves it changed no token. It is safe to run.

```css
/* ---------- section: what this part is for ---------- */

.branch {
  border: 1px solid rgba(255,255,255,.085);
  border-radius: 14px;
  padding: 18px 20px 20px;
}
```

- Use the colour tokens (`var(--text)`, `var(--muted)`, `var(--line)`) before a
  raw value, so a theme can change in one place.
- Write the light theme with `body.light` and the dark theme as the default.
- Put a phone override in the page's phone sheet or in a `@media` block at the
  end of the owner sheet, not in a new file.
- Add a short comment when a value looks odd, and say why it is that number.

## Tools

| Command | What it does |
|---|---|
| `python tools/csscheck.py` | fails on `!important`, a missing file header, a line over 320 characters |
| `python tools/cssfmt.py <file.css>` | re-indents one or more sheets, token-checked |
| `python tools/cssfmt.py --check <file.css>` | shows what the formatter would change |

## Checklist before a commit

- [ ] No `!important` — `python tools/csscheck.py` says `problems: 0`
- [ ] The rule you edited is the one that already owned the property
- [ ] Looked at the page in light and dark, at desktop and phone width
- [ ] `?v=` raised if returning visitors must see it, `CACHE` in `sw.js` raised
- [ ] Commit message says which part of the design moved, and why
