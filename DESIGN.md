---
name: GabiFi
description: A private two-person household ledger that shows one number first, who owes whom.
colors:
  ground: "#f2f2f7"
  card: "#ffffff"
  fill: "#f2f2f7"
  ink: "#111114"
  ink-secondary: "#6b6b70"
  ink-tertiary: "#737378"
  separator: "rgb(60 60 67 / .16)"
  segment-track: "rgb(118 118 128 / .12)"
  owed-green: "#15803d"
  owed-green-text: "#127035"
  owed-green-soft: "#dcfce7"
  on-green: "#ffffff"
  danger-red: "#c62828"
  person-a-indigo: "#4f46e5"
  on-person-a: "#ffffff"
  person-b-amber: "#d97706"
  on-person-b: "#2a1700"
  ground-dark: "#000000"
  card-dark: "#1c1c1e"
  fill-dark: "#2c2c2e"
  ink-dark: "#f5f5f7"
  owed-green-dark: "#30d158"
  person-a-indigo-dark: "#8b8cf8"
  person-b-amber-dark: "#fbbf24"
  danger-red-dark: "#ff6961"
typography:
  amount-entry:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "3.25rem"
    fontWeight: 700
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  display:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  figure:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.35
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
  caption:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
  tab-label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
rounded:
  card: "16px"
  sheet: "14px"
  button: "12px"
  glyph: "10px"
  segment: "9px"
  segment-thumb: "7px"
  pill: "99px"
spacing:
  hair: "0.125rem"
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  base: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.owed-green}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.button}"
    padding: "0.75rem 1.125rem"
  button-secondary:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "0.75rem 1.125rem"
  text-button:
    textColor: "{colors.owed-green-text}"
    typography: "{typography.body}"
    padding: "0.375rem 0.25rem"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
  balance-card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "1.25rem 1.25rem 1.125rem"
  tile:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "0.875rem 1rem"
  row:
    padding: "0.625rem 1rem"
    height: "3.5rem"
  glyph:
    rounded: "{rounded.glyph}"
    size: "2.25rem"
  segmented-control:
    backgroundColor: "{colors.segment-track}"
    rounded: "{rounded.segment}"
    padding: "2px"
  segmented-control-selected:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.segment-thumb}"
    padding: "0.375rem 0.75rem"
  chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.4375rem 0.875rem"
  chip-selected:
    backgroundColor: "{colors.owed-green}"
    textColor: "{colors.on-green}"
  fab:
    backgroundColor: "{colors.owed-green}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.pill}"
    size: "3.5rem"
  sheet:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
  form-row:
    padding: "0.375rem 1rem"
    height: "2.875rem"
  tab-bar:
    textColor: "{colors.ink-tertiary}"
    typography: "{typography.tab-label}"
  tab-bar-selected:
    textColor: "{colors.owed-green-text}"
---

# Design System: GabiFi

## Overview

**Creative North Star: "The Household Wallet"**

GabiFi is the category standard played straight: a calm, native-feeling money app in the register of a phone's own wallet, scaled down to a household of two. It refuses novelty on purpose. The grouped grey ground, white inset cards, hairline separators and one system sans are the conventions people already trust with money, and GabiFi spends no effort being different from them. Its personality comes from being theirs: two fixed person colours, their names in "you" language, and the one number that answers who owes whom.

Hierarchy is carried by size and weight, never by decoration. The balance figure is the largest type on any screen; everything else steps down through a short system-sans ramp with tabular figures wherever money appears. Colour is rationed: one green means "money owed to you" and "do this", indigo and amber mean the two people, red means destructive, and everything else is greys from the platform palette.

It rejects a cute look, a busy dashboard, and the cold banking feel. No illustrations, no gradients, no badges, no chart junk, no ornamental type.

**Key Characteristics:**
- Grouped grey ground with white (or near-black) inset cards and a 16px card radius.
- One green for money owed to you and for primary actions; nothing else is green.
- Each person is a fixed series colour (indigo, amber) used for avatars, tiles, glyph tints and chart columns.
- System sans throughout, tabular figures on every amount.
- One authored 1.75-stroke outline icon set, inlined as SVG symbols.
- Hairline separators inset past the leading glyph, iOS list style.
- Light and dark follow the system; dark is true black with lifted grey surfaces.

## Colors

A platform-neutral grey palette with one money green and two person colours, each re-tuned for dark mode rather than inverted.

### Primary
- **Owed Green** (#15803d light / #30d158 dark): money owed to you (the balance figure when the other person owes you, incoming payment amounts), primary buttons, the title-bar +, selected chips, switches, completed bill checks, focus rings and caret. On it sits **On Green** (#ffffff light / #00210b dark).
- **Owed Green Text** (#127035 light / #30d158 dark): the green when it is small text on the grey ground (text buttons, selected mobile tab), darkened for contrast.
- **Owed Green Soft** (#dcfce7 light / green at 16% dark): the tint behind the settle-up glyph and the selected desktop sidebar item.

### Secondary
- **Person A Indigo** (#4f46e5 light / #8b8cf8 dark), on-colour #ffffff / #0b0b2e: the first person's series colour.
- **Person B Amber** (#d97706 light / #fbbf24 dark), on-colour #2a1700 in both modes: the second person's series colour. Amber at 16% over the card also tints the offline notice.

### Neutral
- **Ground** (#f2f2f7 light / #000000 dark): the page.
- **Card** (#ffffff light / #1c1c1e dark): every grouped surface.
- **Fill** (#f2f2f7 light / #2c2c2e dark): secondary buttons, bar tracks, hover in menus and the desktop sidebar.
- **Ink** (#111114 / #f5f5f7), **Ink Secondary** (#6b6b70 / #a1a1a6), **Ink Tertiary** (#737378 / #8e8e93): primary text, supporting text, and the quietest text (inactive tabs, chevrons, chart scale, paid-bill amounts).
- **Separator** (rgb(60 60 67 / .16) light / rgb(84 84 88 / .55) dark): hairlines, sheet grabber, unchecked bill rings.
- **Segment Track** (rgb(118 118 128 / .12) light / .24 dark): segmented control track.
- **Danger Red** (#c62828 / #ff6961): delete actions and form errors only.

Inside a sheet in dark mode the surfaces lift one step (ground #1c1c1e, card #2c2c2e, fill #3a3a3c) so the sheet reads above the black page. The dark selected segment is #636366. The toast is always dark (#1c1c1e light mode, #3a3a3c dark) with its action in #30d158.

### Named Rules
**The Green Means Yours Rule.** Green is reserved for money owed to you and for the one action to take. When you owe, the balance figure is ink, not red and not green. A green element that is neither money-in nor an action is wrong.

**The Fixed Person Rule.** Each person keeps one series colour everywhere (avatar, paid tile dot, row glyph tint, chart column), resolved by position in the people list, never by who is viewing. Person colours never carry meaning beyond "whose".

## Typography

**Display / Body Font:** the system sans (system-ui, -apple-system, "Segoe UI", Roboto, sans-serif). No web fonts. On iOS the root font is `-apple-system-body`, so Dynamic Type scales the whole rem ramp.

All sizes are rem so larger system text scales the layout. Every amount uses tabular numerals (`.num`, `.amt`, figure roles).

### Hierarchy
- **Amount entry** (700, 3.25rem, -0.03em, tabular): the amount field in the add sheet, with a 2.25rem/600 tertiary-ink currency sign.
- **Display** (700, 2.75rem, line-height 1.1, -0.03em, tabular): the balance figure only. One per screen.
- **Headline** (700, 2.125rem, -0.02em): page titles in the top bar. The desktop sidebar brand uses 1.375rem/700.
- **Title** (700, 1.25rem, -0.01em): section heads ("Recurring bills", "Recent activity").
- **Figure** (600, 1.25rem, -0.01em, tabular): tile totals.
- **Body** (400, 1.0625rem, line-height 1.35): base text, row titles at 500, text buttons; sheet titles at 600.
- **Label** (500, 0.9375rem): balance label, segmented options, desktop sidebar items, chips (400), toast.
- **Caption** (400, 0.8125rem): row subtitles, tile labels, legend, hints, day headers (500).
- **Tab label** (500, 0.6875rem): mobile tab bar and chart month labels.

**The No Kicker Rule.** No uppercase labels, eyebrows or tracked-out small caps anywhere. Section heads are sentence-case titles.

## Layout

- **Mobile shell:** single column, max 34rem, 1rem side padding, bottom padding clears the tab bar and safe area. Sections are a grid with 1.5rem gaps; inside a group, head and card sit 0.5rem apart. Tiles are a two-column grid with 0.625rem gaps.
- **Desktop (min-width 900px):** a 15rem sticky left sidebar (brand, full-width "Add expense" primary button, vertical nav) beside a content area up to 68rem with 2rem padding. Home becomes two columns (1.1fr | 1fr, 1.5rem gap): balance, tiles, bills and month breakdown on the left, recent activity on the right. Stats becomes two columns with the 12-month chart spanning both. Activity is capped at 40rem.
- **Spacing rhythm:** rem steps of 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 1, 1.25, 1.5. Rows are at least 3.5rem tall; form rows at least 2.875rem.
- **Safe areas:** top bar, tab bar, toast and sheets all add `env(safe-area-inset-*)`.

## Elevation & Depth

Mostly flat with tonal layering: cards separate from the ground by tone first and a whisper of shadow second. In dark mode card shadow is removed entirely and tone does all the work.

**Shadow Vocabulary:**
- **Card whisper** (`0 1px 2px rgb(0 0 0 / .04), 0 2px 8px rgb(0 0 0 / .04)`; `none` in dark): cards, tiles, chips, select pills, danger button.
- **Segment thumb** (`0 1px 3px rgb(0 0 0 / .12), 0 0 0 .5px rgb(0 0 0 / .04)`): the selected segment.
- **Popover** (`0 10px 40px rgb(0 0 0 / .18)`): the person menu. **Toast** (`0 10px 30px rgb(0 0 0 / .25)`).
- **Switch knob** (`0 2px 4px rgb(0 0 0 / .2)`).

The mobile tab bar is translucent material: card colour at 86% with `saturate(180%) blur(20px)` and a top hairline. Sheet backdrop is black at 32%.

**The Tone Before Shadow Rule.** Depth is ground-to-card contrast. If a surface needs a heavier shadow to read, its tone is wrong.

## Shapes

Continuous, soft rounding scaled to size: cards 16px, menus and sheets 14px (top corners only on mobile, all four on desktop at 16px), buttons and notices 12px, glyph tiles, select pills and sidebar items 10px, segmented track 9px with a 7px thumb, chips, tracks, switches and the grabber fully rounded. Chart columns are 5px on top and 2px at the base. Avatars, the title-bar +, bill checks and legend dots are circles.

Borders are almost absent: half-pixel hairlines for the tab bar and sidebar edge, 1px separators drawn as background gradients inset 4rem past the glyph (1rem in form rows), and a 1.5px ring on unchecked bill checks.

**Icons:** one authored outline set on a 24px grid, stroke 1.75, round caps and joins, `fill: none`, drawn in `currentColor` and inlined as `<symbol>`s: interface icons `i-*` (home, list, chart, plus, check, arrow, close, download, chev, cloud) and category icons `c-*` (cart, dining, fuel, house, bolt, drop, shield, heart, play, phone, plane, bag, leaf, ticket, music, wifi, car, bed, doc, bug). Default size 1.375rem; 1.25rem in glyphs and desktop nav; 1.625rem in the mobile tab bar; the add-button plus uses stroke 2.25 and the bill check 1rem at 2.5. When no category matches, the glyph shows the category's initial letter.

## Components

### Buttons
Quiet and platform-native; green fill marks the action to take.
- **Primary:** owed green fill, on-green text, 600, 12px radius, 0.75rem by 1.125rem. Hover brightens (`brightness(1.06)`), active scales to 0.97, disabled sits at 45% opacity.
- **Secondary:** fill grey, ink text, same shape and states.
- **Text button:** green text, no chrome, body size; `.strong` raises to 600; the danger variant is red and pushed left in form action rows.
- **Danger button:** full-width card-coloured button with red 500 text and the card whisper.

### Balance card (signature)
The first thing on Home. Card with 1.25rem padding: a 0.9375rem/500 secondary label in "you" language, the display figure (green only when owed to you), then a foot row with the settle-by date and a primary "Settle up" button.

### Paid tiles
Two cards side by side: caption label with an 0.5rem person-colour dot, figure-role total. A caption note under them spans both columns.

### Rows and glyphs
Lists are one card containing rows: a 2.25rem, 10px-radius glyph, a title and caption subtitle that ellipsis, a trailing tabular amount, and an optional chevron. Glyph tint is the owner's colour at 14% over the card, icon at 72% mixed toward ink. Incoming payments use the green glyph with the arrow icon. Hover darkens by ink at 4%, active 8%.

### Recurring bill rows
A row with a trailing 1.625rem check ring. Logged bills fill the ring green with a white check, dim the amount to tertiary ink and stop responding to hover. A new check pops (0.6 to 1.12 to 1 scale over 0.35s).

### Segmented control
Translucent grey track, 2px inset, 9px radius; options at 0.9375rem/500; selected option is a card-coloured thumb (#636366 in dark) with the segment shadow and 600 weight. A `.small` variant drops to 0.8125rem.

### Chips
Horizontally scrolling category pills at the sheet edge: card fill, whisper shadow, fully rounded. Pressed chips turn green.

### Inputs
Form rows inside a card: a 6.5rem leading label, right-aligned borderless input or select, inset hairlines. The label turns green while the row has focus. Switches are 3.125rem by 1.875rem pills, fill grey off and green on, with a white knob that slides 1.25rem.

### Navigation
- **Mobile:** a three-item translucent tab bar (Home, Activity, Stats), tertiary-ink items, green-text selected item, with no floating button. Adding a one-off expense is always visible: a full-width green "Add expense" button under this month's tiles on Home, and a 2.25rem round green + beside the avatar in the title bar on every view.
- **Desktop:** the title-bar + is hidden; the sidebar carries the brand, a primary "Add expense" button and vertical items that hover to fill grey and select to green-soft with green 600 text.
- **Person menu:** the avatar (2.25rem circle in the viewer's person colour) opens a popover listing both people, with a green check on the current one.

### Sheets
A `dialog` that rises from the bottom on mobile (full width, 94dvh max, top-rounded 14px, grabber, slides up over 0.32s) and becomes a centred 28rem card on desktop (16px radius, 86vh max, scales in from 0.96 over 0.25s, no grabber). A sticky three-column head holds cancel, a centred 600 title and the confirm action.

### Stats chart
Twelve stacked columns per month, person A over person B, separated by 1px, on a 10rem plot with hairline gridlines at top and middle; month labels in tab-label size with the current month in ink 600. Category breakdown rows use a 0.375rem neutral track filled with ink at 45%.

### Toast
Dark pill-cornered (14px) bar centred above the tab bar (2rem from bottom on desktop), label size, with a green undo action. Rises in over 0.3s.

## Do's and Don'ts

### Do:
- **Do** keep the balance figure the largest type on screen (2.75rem/700) and the first card on Home.
- **Do** use owed green (#15803d / #30d158) only for money owed to you and for the primary action.
- **Do** colour anything person-specific with that person's fixed series colour (#4f46e5 / #d97706, dark #8b8cf8 / #fbbf24) and its on-colour.
- **Do** set every amount in tabular numerals.
- **Do** draw new icons in the existing 24px, 1.75-stroke, round-cap outline style and add them as `c-*` or `i-*` symbols.
- **Do** size type in rem so Dynamic Type and browser text settings scale the layout.
- **Do** use the shared ease (`cubic-bezier(.22, 1, .36, 1)`) for motion and let the reduced-motion block collapse it.
- **Do** give every new surface a dark value, re-tuned, not inverted.

### Don't:
- **Don't** colour a debt you owe red or green; it stays ink.
- **Don't** add uppercase kickers, eyebrows or tracked small-caps labels.
- **Don't** use emoji, filled or multi-colour icons, or an icon package.
- **Don't** add web fonts, gradients, illustrations or decorative imagery.
- **Don't** add a second accent colour or give the person colours semantic meaning.
- **Don't** put heavy shadows on cards; in dark mode cards have no shadow.
- **Don't** use green fill for anything that is not an action or money owed to you.
