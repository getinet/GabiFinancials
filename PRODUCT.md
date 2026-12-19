# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two people who share a household, for example a couple. Both use it equally and both are admins. There are no other users and never will be. They use it in two situations, about equally often:
- **Day to day:** logging an expense on a phone right after paying, usually one-handed, in a few seconds. They also glance at who currently owes whom.
- **Monthly check-in:** at the end of the month they review the month together, settle up and look at where the money went. This often happens on a laptop or desktop.

## Product Purpose

Keeps a running, trusted record of shared household spending so that neither person has to keep a tally in their head. Each person logs what they paid; the app splits everything 50/50 and shows a single number: who owes whom and how much. It is working when settling up takes one glance and one tap, and neither person questions the figure.

## Positioning

It is a private ledger for exactly two people, running on their own home server. There are no accounts, no group features, no ads and no data leaving the house. Its whole surface is shaped around one recurring household rhythm: recurring bills logged with one tap each month, and a settle-up at the end of the month.

## Operating Context

- Installed as a PWA on both phones' home screens, and also opened in a desktop browser. It must be good on both, not merely work on desktop.
- Self-hosted on a home server and reached over the LAN or Tailscale.
- Rituals: recurring bills logged each month (rent, utilities, subscriptions) and settling up by the end of the month.

## Capabilities and Constraints

- Expenses: payer, amount, category, note and date. They can be added, edited and deleted.
- Recurring bills belong to one person. A bill is either a fixed amount or "varies", which asks for the amount on tap. It shows as added once it has been logged this month.
- Balance: 50/50 split over all time, adjusted by recorded payments between the two. A payment is recorded with "Settle up".
- Stats: totals per person, spending per person over the last 12 months, and spending by category.
- Backup: download the database.
- Optional shared password.
- Works offline with read-only cached data.
- Stack: vanilla HTML, CSS and JS served by a standard-library Python server. No build step, no frameworks, no external runtime dependencies (no web-font CDNs).
- Currency: USD. Money is stored in integer cents.
- Terminology: "owes", "settle up", "paid", "bills", "payment".

## Brand Commitments

- Name: **GabiFi**. Don't invent a meaning or backstory for the name.
- Its personality should feel like *theirs*: a private household object, not a fintech product.
- Standing preference (chosen 2026-12-19): use familiar money-app conventions played straight, not a novelty look. The finish should match Apple Wallet / Apple Cash and Copilot Money. Avoid a cute look, a busy screen, or a cold banking feel.

## Evidence on Hand

Real data lives in the household's `household.db` and is not in the repo. There is no logo or brand asset beyond the placeholder icon. Don't fabricate sample people, testimonials or figures in the UI.

## Product Principles

1. **One number first.** Who owes whom is always the first thing on screen.
2. **Logging is a few seconds' work.** The common path is fast and one-handed.
3. **Trust the figure.** Every amount can be traced back to entries the two of them can see and fix.
4. **Private and household-sized.** No growth features and no social layer. Nothing should appear that only makes sense at scale.

## Accessibility & Inclusion

- Follow the system light/dark setting.
- Respect larger system text sizes without layouts breaking.
- Designed for both mobile (one hand, touch) and desktop (wide screen, keyboard and pointer).
