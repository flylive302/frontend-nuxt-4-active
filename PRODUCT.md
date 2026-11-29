# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

One web UI everywhere: a Nuxt SPA (`ssr: false`) served on the web and bundled into Capacitor shells (`android/`, `ios/`, appId `com.flylive.app`). There is no per-OS design language. Mobile-first, portrait, dark only (`<html class="dark">`, colour-mode switching off). English only (`lang="en"`); no right-to-left support is planned. Confirmed by the owner 2026-11-29.

## Users

**Primary: the listener / gifter** — someone who joins a Room to hang out, listen, chat and send gifts. When a screen has to choose, it is built for this person first. Confirmed by the owner 2026-11-29.

Secondary, in the order the product defines them (`docs/CONTEXT.md` is the glossary):

- **Speaker** — holds a Seat and produces audio; receives gifts.
- **Room owner / admin** — runs a Room: seats, kicks and blocks, DJ music, the Room Video.
- **Agency member / owner** — earn through agency runs and milestones.
- **Reviewer (reseller)** — sells coins and pays out diamonds.

Usage context read from the repo, not stated by the owner: pricing is in PKR, and low-end Android phones (4 GB RAM or less) are a recurring engineering constraint.

## Product Purpose

FlyLive is a live audio-room app with a virtual economy. People gather in Rooms, a few speak from Seats while most listen, and listeners spend Coins on gifts for the people on the Seats.

Success for the primary user: getting into a lively Room fast, following what is happening in it, and sending a gift without friction.

## Positioning

**Rooms that do more.** One Room holds voice Seats, DJ music, watch-together Room Video and games at the same time. Confirmed by the owner 2026-11-29.

## Operating Context

- Used on a phone, held upright, often for long sessions inside a single Room.
- The Room is the centre of the product; home, inbox, profile, mall, ranks and events lead into or out of it.
- Realtime throughout: seats, gifts, chat and balances change while the user watches.
- Money moves in two directions: Coins are bought and spent; Diamonds are earned and cashed out through resellers.

## Capabilities and Constraints

- Rooms: 5–30 Seats (cap rises with Room Level), unbounded Listeners, one DJ at a time, at most one Room Video per Room, in-room games.
- Economy: Coins (spend), Diamonds (earn), gifts and lucky gifts, VIP, mall props and badges, wealth/charm levels, leaderboards, rewards, recharge events.
- Social and events: inbox with an official inbox, notifications, agencies, CP event, Pretty ID.
- Terminology is fixed by `docs/CONTEXT.md` — use its words (Room, Seat, Speaker, Listener, DJ, Coin, Diamond) in UI copy.
- Must stay smooth on low-end Android WebViews; heavy animation is rationed on those devices.
- Zoom is disabled in the viewport meta and safe-area insets are handled explicitly.
- Live with real users: no change may drop people from Rooms or Seats.

Open decisions (not answered, do not assume): target age group; named competitors; whether the product is marketed outside Pakistan.

## Brand Commitments

- Name: **FlyLive** (one word, capital F and L).
- Logos: `public/logos/flylive-logo-wide.png`, `public/logos/logo-full.webp`.
- Dark-only interface.
- No tagline and no written voice or tone rules exist. Do not invent them.

## Evidence on Hand

- Domain glossary: `docs/CONTEXT.md` (Flylive root).
- Asset inventory: `docs/reference/frontend-asset-inventory.md`.
- The running app itself is the visual record; no `DESIGN.md` existed before 2026-11-29.
- Absent — must not be fabricated: testimonials, user counts, press, store-listing copy, competitor comparisons.

## Product Principles

1. **The listener comes first.** When a screen cannot serve everyone, it serves the person listening and gifting.
2. **The Room is the product.** Anything that pulls attention out of a live Room needs a reason.
3. **Many things at once, still readable.** Voice, music, video, games and gifts share one screen; each new element must not bury the others.
4. **Fast on a cheap phone.** A feature that stutters on a low-end Android is not finished.
5. **Money is always clear.** A user must never be unsure what a tap will cost or what they earned.

## Accessibility & Inclusion

No standard has been set. Existing behaviour to keep: `prefers-reduced-motion` is honoured in `app/assets/css/main.css`.
