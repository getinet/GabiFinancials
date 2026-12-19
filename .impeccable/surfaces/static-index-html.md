---
version: 1
slug: "static-index-html"
primary_target: "static/index.html"
related_targets: ["static/style.css","static/app.js"]
---

# Surface: Gabi app (all screens)

Scope: static/index.html, static/style.css, static/app.js — the whole PWA (Home, Activity, Stats, add/edit sheets).
Mode: operate.
Audience/job: see PRODUCT.md. Two people; log in seconds on a phone, review monthly on desktop.
Constraints: vanilla HTML/CSS/JS, no build, no external deps, system fonts; light/dark by system; large text safe; good on mobile and desktop.
Quality bar (user-named, canon chosen): Apple Wallet / Apple Cash, Copilot Money.

## Direction contract

THESIS: The category standard played straight: a calm, native-feeling money app where "who owes whom" is the first and largest thing, refusing novelty and dashboard clutter.

OWN-WORLD: Light grey grouped ground (#f2f2f7 family) with white inset cards, dark mode on #000/#1c1c1e; one green for money owed to you and primary actions; each person a fixed series colour (indigo, amber); system sans, tabular figures; one consistent 1.75-stroke SVG icon set; 16px card radius, hairline separators inset past icons.

STORY: Open the app, read the one number in "you" language, tap a recurring bill or the add button to log in seconds, and at month end record the payment; on desktop scan activity and stats side by side.

FIRST VIEWPORT: Mobile: top bar (Gabi, person avatar switcher); balance card with large green figure, settle date and "Settle up"; two paid tiles; bills list; floating round green + bottom-right above a three-item tab bar. Desktop: left sidebar nav with Add button, home in two columns (balance+month+bills | recent activity).

FORM: canon (the usual), chosen by the user over the dealt hand; seed: 3fdc370a4218ec75. Composition from .impeccable/mocks/decision/canon.html.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
