---
name: FlyLive
description: Dark-only, mobile-first portrait interface for live audio Rooms, built on Nuxt UI 4 and Tailwind 4.
colors:
  primary: "#ff2465"
  primary-400: "#ff6992"
  primary-50: "#fff0f3"
  secondary: "oklch(62.7% 0.265 303.9)"
  tertiary: "oklch(82.8% 0.189 84.429)"
  gold: "oklch(82.8% 0.189 84.429)"
  info: "oklch(68.5% 0.169 237.323)"
  success: "oklch(69.6% 0.17 162.48)"
  warning: "oklch(79.5% 0.184 86.047)"
  error: "oklch(63.7% 0.237 25.331)"
  neutral-900: "#000002"
  neutral-950: "#000A0A"
  neutral-800: "#262626"
  neutral-700: "#404040"
  neutral-500: "#737373"
  neutral-400: "#A1A1A1"
  neutral-300: "#D4D4D4"
  neutral-200: "#E5E5E5"
  white: "#ffffff"
typography:
  headline:
    fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.333
  title:
    fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.556
  section-title:
    fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.429
  body-strong:
    fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.429
  label:
    fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.333
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  "2xl": "16px"
  "3xl": "24px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-50}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  button-primary-soft:
    textColor: "{colors.primary-50}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  button-neutral-soft:
    backgroundColor: "{colors.neutral-800}"
    textColor: "{colors.neutral-200}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  button-neutral-ghost:
    textColor: "{colors.neutral-200}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  input:
    backgroundColor: "{colors.neutral-900}"
    textColor: "{colors.white}"
    rounded: "{rounded.md}"
  drawer:
    backgroundColor: "{colors.neutral-950}"
  unread-badge:
    backgroundColor: "{colors.error}"
    textColor: "{colors.white}"
    rounded: "{rounded.full}"
    height: "20px"
  nav-footer:
    rounded: "{rounded.xl}"
    padding: "4px 8px"
  room-card:
    rounded: "{rounded.3xl}"
  chat-bubble:
    textColor: "{colors.neutral-200}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.md}"
    padding: "8px"
---

# Design System: FlyLive

<!-- Recorded 2026-11-29 from shipped code (scan mode). Every value below was read from app/assets/css/main.css, app/app.config.ts, the Nuxt UI 4.7.1 / Tailwind 4.2.4 theme the app compiles against, or a component under app/. North Star, typeface status, depth stance and the gold token were confirmed by the owner 2026-11-29. -->

## Overview

**Creative North Star: "The Stage in the Dark"**

FlyLive is a near-black canvas with one loud colour on it. The page background is almost pure black, and brand pink is the only accent that appears on every screen: as filled buttons, as 10–30% tints behind controls, as rings around avatars and chips, and as a large blurred glow at the top of the home and sign-in screens.

Inside a Room the canvas is replaced by a full-bleed photo, the lit stage of the app, and every control floats on top of it as a translucent dark or tinted plate with bright text. The Room owner can re-colour the accent for their own Room, so the pink gives way to the Room's theme colour there and nowhere else. Catalogue art (gifts, avatar frames, badges, VIP cards, event artwork) is the rich, illustrated layer; the interface around it stays flat and plain so the art reads.

Density is high and sizes are small: most text is 14px or 12px, most gaps are 8px. Motion is short, and anything that loops or runs on many elements at once animates transform and opacity only, because the app must stay smooth on low-end Android phones. Event areas (Pretty ID, CP event, Recharge) carry their own scoped skins with their own colours and typefaces; those skins are not part of this system and are not to be reused outside their event.

**Key Characteristics:**
- Dark only. One near-black canvas, no light theme.
- One brand accent (pink) plus two supporting accents (purple, amber) and four status colours.
- Translucent flat plates over photos and art; no frosted glass.
- Small type; hierarchy from weight and colour.
- Pill and circle shapes for people and counts; soft rectangles for controls and panels.
- Short motion; looping effects are transform and opacity only, because long sessions on cheap phones set the limit.

## Colors

A near-black neutral base carrying one saturated pink, with purple and amber as supporting accents and stock status colours.

### Primary
- **FlyLive Pink** (`primary`): the brand accent. Filled primary buttons, the active tab in the home footer, avatar and chip rings, section-title bars, progress bars, focus rings, and the blurred glow at the top of the home and auth layouts. Used most often as a tint, not a fill: 10%, 15%, 20% and 30% pink over the dark canvas for soft buttons, chat name chips and selected gift cells.
- **Pink 400** (`primary-400`): lighter pink for accent text and hover text on dark.
- **Pink 50** (`primary-50`): the text colour on every primary, secondary and tertiary button, in all six button variants.

### Secondary
- **Purple** (`secondary`): second accent. Diamond amounts and their gem icon, secondary buttons and badges, and the highlight ring on a Seat someone is being invited to.

### Tertiary
- **Amber** (`tertiary`): third accent. Coin screens: the coin balance, coin requests and reseller choice, price buttons, and milestone tier badges. In dark mode it renders amber step 400: `main.css` `.dark` pins the other roles to step 500 but not `tertiary`, so Nuxt UI's dark default (400) applies.
- **Gold** (`gold`): coins and winners. The lucky-number badge, the winner crown and gold-toned amounts. `gold` is a real token (`--color-gold` in `app/assets/css/main.css` `@theme static`), used as `text-gold` / `bg-gold`, with the same value as amber-400.

### Neutral
- **Canvas Black** (`neutral-900`): the page background on `html` and `body`, the default surface for inputs, and the loading screen.
- **Sheet Black** (`neutral-950`): drawer surfaces, and at 50–80% opacity the plate behind anything placed over a photo (seat names, room-card captions, the home footer bar, the scrolled header).
- **Raised Grey** (`neutral-800`): raised and muted surfaces (cards inside drawers, neutral soft buttons, skeletons) and the default border.
- **Line Grey** (`neutral-700`): stronger borders, input rings, hover state of neutral surfaces.
- **Dimmed Text** (`neutral-500`): placeholders and the least important text.
- **Muted Text** (`neutral-400`): secondary text. The single most used text colour in the app.
- **Toned Text** (`neutral-300`): text one step below default.
- **Default Text** (`neutral-200`): body text.
- **White** (`white`): headings, names, counts, and all text placed over photos or tints. Also used at 5–30% as hairline rings and faint fills on dark plates.

### Status
- **Info** (`info`), **Success** (`success`), **Warning** (`warning`), **Error** (`error`): stock Tailwind sky, emerald, yellow and red at step 500. Error doubles as the unread-count badge fill; success is the live dot on room cards.

### Known Drift
Outside the Pretty ID, CP event and Recharge skins, raw palette classes remain only in these places, each kept on purpose and not to be copied: the ranking podium and entry-row gold / silver / bronze medal set (`yellow-*`, `zinc-*`, `amber-*`; owner decided 2026-12-06 to keep it raw); `system_reward` / `reward_claim` in `transactionConstants` (`text-yellow-500`); the LevelUp modal gradient end (`to-yellow-300`); and the YouTube mark in the room video panel (`text-red-500`).

### Named Rules
**The Tint Before Fill Rule.** Pink appears as a 10–30% tint with a pink ring far more often than as a solid fill. Solid pink is kept for the one main action in a view and the active footer tab.

**The Room Owns Its Accent Rule.** Inside a Room, and in every drawer opened from it, the accent is `var(--room-theme)` falling back to pink. Room chrome must use the `primary` token, never a literal pink, so the owner's theme colour reaches it.

**The Role Name Rule.** Colour is mostly applied through role names (`primary`, `secondary`, `tertiary`, `info`, `success`, `warning`, `error`, `neutral`, and the Nuxt UI `default` / `muted` / `elevated` / `accented` surface and text aliases). Prefer them; they are what the theme, the Room accent and the button variants are wired to.

## Typography

**Display Font:** none chosen yet (open decision)
**Body Font:** the device's system sans-serif (Tailwind's default `ui-sans-serif, system-ui, sans-serif` stack)
**Label/Mono Font:** same stack; the system monospace appears in a handful of ID and code fields only

**Character:** No typeface has been chosen yet; this is an open decision. Until it is made, no web font is shipped for the main app and text renders in whatever sans-serif the phone provides. Hierarchy comes from weight and colour, not from size or typeface: most text is bold or semibold at 12–14px.

### Hierarchy
- **Headline** (700, 1.5rem / 24px, 1.333): page and modal headings, large amounts.
- **Title** (600, 1.125rem / 18px, 1.556): drawer and card titles. Counts on room cards use the same size in bold.
- **Section Title** (700, 1rem / 16px, 1.5): the label next to the gradient bar that opens each section; also the size of text on the largest buttons.
- **Body** (400, 0.875rem / 14px, 1.429): default reading text.
- **Body Strong** (600, 0.875rem / 14px, 1.429): chat messages, names, list rows. In a Room nearly all text is this or bolder, because it sits on a photo.
- **Label** (600, 0.75rem / 12px, 1.333): seat names, timestamps, prices under gifts, captions, small button text.

### Named Rules
**The Weight Carries It Rule.** Steps in importance are made with weight (400 → 600 → 700) and colour (muted grey → default → white), not with bigger type. Sizes above 24px are rare and belong to one-off celebration moments.

**The Tight Line Rule.** Names and counts that sit on plates over a photo use a line-height of 1 so the plate hugs the text.

## Layout

One column, phone portrait, edge to edge. Pages keep a small side gutter (8–16px) and stack sections vertically; there is no desktop grid. The two wider breakpoints (`sm` 640px, `md` 768px) are used sparingly, and a custom `short-landscape` variant (landscape and at most 500px tall) handles a phone turned sideways, where height is the scarce axis.

Spacing follows Tailwind's 4px scale. The working steps are 4px (inside chips), 8px (the default gap, by a wide margin), 12px and 16px (panel padding), with 24–32px for vertical breathing room between blocks.

Fixed chrome respects the device safe areas through the `.safe-area`, `.safe-area-top` and `.safe-area-bottom` helpers; drawers and slide-overs get the matching padding from the app config. Zoom is disabled and text selection is off except in fields and opted-in message text.

The home shell is a fixed header (logo left, three icon buttons right) and a floating footer bar inset 8px from the sides and 16px from the bottom. The Room is a full-screen stage: background photo, then header, seat grid, chat, and a single bottom row of equal icon buttons (32px icons), each either acting directly or opening a drawer.

## Elevation & Depth

Depth is a hybrid. Panels are lifted by tonal layering: a surface is raised by being lighter (Canvas Black → Sheet Black → Raised Grey → Line Grey) or, over a photo, by a translucent dark plate with a hairline white or pink ring. Cast shadow is kept for one job, a glow in the accent colour under accent controls. Stock grey Tailwind shadows also sit on some small chips and tiles in the build today; they are recorded below as existing, not as a pattern to extend.

`backdrop-filter` is banned across the main app. It caused GPU stalls on low-end Android WebViews, so the former frosted panels are now flat translucent fills (`neutral-950` at 50–80%, or `default` at 95% for sticky table heads). Element blur is still part of the look: the large pink glow behind the home and auth layouts is a blurred circle (`blur-3xl`), which is a one-time paint and is allowed.

### Shadow Vocabulary
- **Chip shadow** (Tailwind `shadow-md`, existing): caption plates and stat chips on room cards.
- **Lift shadow** (Tailwind `shadow-lg`, existing): small icon tiles and flags over photos.
- **Accent glow** (Tailwind `shadow-lg` tinted `primary` at 50%, or `shadow-xl` tinted `primary` at 10%): the round Room header buttons and the Room title plate. The only shadow new accent controls may use.
- **Speaking ring** (`box-shadow: 0 0 0 2px var(--seat-ring-color, #f97316)`): painted once around a speaking Seat; only its scale and opacity animate.
- **VIP still glow** (`text-shadow: 0 0 6px var(--vip-glint-color)`): VIP names when motion is off.

### Named Rules
**The Glow Is For Accents Rule.** Panels get their lift from tone. A shadow is a glow in the accent colour, and only accent controls carry one.

**The No Backdrop Filter Rule.** Never use `backdrop-filter` or `backdrop-blur`. A panel over content is a flat translucent fill.

**The Paint Once Rule.** Anything that animates continuously (speaking rings, VIP name glints, glows) animates `transform` and `opacity` only. Shadows, backgrounds and blurs are painted once and left alone.

## Shapes

Two families. People and counts are round: avatars, live dots, unread badges, mute markers and the Room's header buttons are full circles or pills. Controls and containers are soft rectangles on a 4px base radius: buttons, inputs and chat chips at 6px, list cards and panels at 8px, floating bars and seat-name plates at 12px, and the room card at 24px with a superellipse corner where the browser supports it (`.squircle`).

Borders are hairlines: 1px rings in white at 10–30% on dark plates, or in pink (solid or 10–30%) on tinted ones. Joined controls square off the touching corners (the chat input and its send button form one pill). Section titles open with a short vertical gradient bar (6px wide, 20px tall, fully rounded).

## Components

### Buttons
Nuxt UI `UButton` throughout. Flat, compact, colour-led.
- **Shape:** gently rounded (6px). Icon-only Room header buttons are forced to full circles.
- **Primary (solid):** pink fill, Pink 50 text. Largest size is 16px text with 8px 12px padding; in the Room's bottom row the padding drops to 4px around a 32px icon.
- **Soft / Subtle:** the workhorses. 10% tint of the button colour, 15% on hover and press; subtle adds a 25% inset ring. Text is Pink 50 for the three accent colours.
- **Ghost / Link:** no fill until pressed (10% tint). Used for header icons and inline actions.
- **Neutral:** Raised Grey fill with default text for soft; transparent for ghost.
- **Hover / Focus / Disabled:** colour transition only. Solid dims to 75%. Focus shows a 2px outline or ring in the button colour. Disabled is 75% opacity.
- **Press feedback:** custom tappable tiles shrink slightly on press (`scale` 0.95). The Follow button bounces and throws a short pink particle burst.

### Chips and Badges
- **Name chip (chat):** 30% pink fill, 1px pink ring, 6px radius, bold 14px name with a 12px timestamp.
- **Chat bubble (default):** 50% pink fill, 1px pink ring, 6px radius, 8px padding, semibold 14px text. Users with a catalogue bubble get its artwork as the frame instead.
- **Stat chip (over photos):** Sheet Black at 50%, 1px pink ring at 10%, bold white number with a small coin image.
- **Unread badge:** error-red pill, white bold 12px, minimum 20px, pinned to the top-right of its icon.
- **Live dot:** 8px success-green dot with a pinging halo.
- **Nuxt UI `UBadge`:** used for statuses in lists, mostly soft and subtle variants.

### Cards / Containers
- **Corner Style:** 8px for list cards and panels, 12px for floating plates, 24px for room cards.
- **Background:** Raised Grey on the canvas; Sheet Black at 50–80% over photos; pink at 10–30% for highlighted rows.
- **Shadow Strategy:** see Elevation & Depth. Most containers have none.
- **Border:** optional hairline, white at 10% or Line Grey.
- **Internal Padding:** 8–16px.
- **Drawers:** the main container for secondary tasks. Sheet Black surface, bottom-anchored, safe-area padded; side drawers take at least 96% of the width. Inside a Room they inherit the Room's theme colour.
- **Flat glass plate (`BgGlass`):** Sheet Black at 70%, 12px radius, inner white 20% ring on focus-within.

### Inputs / Fields
- **Style:** Nuxt UI `UInput` inside `UFormField`. Canvas Black fill, white text, 1px inset Line Grey ring, 6px radius, dimmed placeholder.
- **Focus:** the ring becomes 2px in the accent colour.
- **Error / Disabled:** error-red ring and message from the form field; disabled is 75% opacity.
- **Chat composer:** a bar docked above the keyboard on `default` at 95%, pink 30% top border; the input and send button join into one pill.

### Navigation
- **Home header:** fixed, transparent at the top of the page; after 8px of scroll a Sheet Black 80% layer with a white 10% bottom line fades in (opacity only). Logo left; leaderboard, official inbox and search as ghost icon buttons right.
- **Home footer:** a floating bar (Sheet Black 50%, white 10% ring, 12px radius) with five equal slots. The active tab is a solid pink square button; inactive tabs are ghost. The fifth slot is the user's own avatar.
- **Inner pages (`NavAlt`):** fixed top bar, Sheet Black 50% with a white 50% bottom line, back chevron left, centred 16px semibold title or two linked tabs, the active one marked by a diagonal gradient.
- **Page change:** every navigation is a native View Transition: a 100ms horizontal slide, forward in from the right, back out to the right. Tabs that share a shell keep their header and footer pinned while only the content slides.

### Room Card
The entry point to a Room. A 24px-radius photo tile with chips floating on it: lock tile, country flag and XP chip along the top; along the bottom a plate with the owner's ringed avatar, the Room name (bold 14px, marquee when long), a live dot and the listener count. Tapping shrinks the card to 90% while the join is pending, then the card expands into the full-screen Room (300ms in, 200ms back) while the rest of the page fades to black.

### Seat
A circular avatar, optionally wrapped in the user's animated frame, with the name on a 12px-radius Sheet Black 50% plate beneath it and a gift total under that. A muted Seat shows a small dark circle with a red mic-off icon at the bottom-right. A speaking Seat shows a 2px ring that breathes (scale 1 → 1.1, 1.2s). Joining and leaving pops the avatar (scale and fade, 150ms).

### Avatar
Always a circle. May carry a catalogue frame drawn around it (animated, or pinned to a still frame in dense lists and on low-end devices). On dark or photo backgrounds it often takes a 2px pink ring.

### VIP Name
VIP names are always white. The VIP level's colour shows only as a glint that sweeps across the letters; with motion off it becomes a static 6px glow in that colour.

## Do's and Don'ts

### Do:
- **Do** keep the interface dark only, on Canvas Black, with Sheet Black for drawers and plates.
- **Do** reach for a 10–30% pink tint with a pink ring before a solid pink fill.
- **Do** use the `primary` token inside Rooms and their drawers so the Room's theme colour applies.
- **Do** put text that sits over a photo on a translucent Sheet Black plate (50–80%) and set it white, bold or semibold.
- **Do** use `gold` for coins and winners, and lift panels with tone; keep glow shadows for accent controls.
- **Do** build hierarchy with weight and the white → default → muted text steps.
- **Do** keep avatars, live dots and unread badges fully round, and controls on the 6 / 8 / 12px radii.
- **Do** keep transitions at 100–300ms, limit looping animations to `transform` and `opacity`, and honour `prefers-reduced-motion` as the global stylesheet does.
- **Do** pad fixed chrome and drawers for the device safe areas.
- **Do** use Lucide icons, bundled at build time, for interface icons.

### Don't:
- **Don't** use `backdrop-filter` or `backdrop-blur` anywhere in the main app; use a flat translucent fill.
- **Don't** animate `box-shadow` or blur in a looping animation, and don't transition `background-color` on the scroll-tinted home header; fade the opacity of a layer that is already painted.
- **Don't** add a light theme or a colour-mode switch.
- **Don't** hard-code pink in Room chrome; it breaks the Room's theme colour.
- **Don't** reuse the Pretty ID, CP event or Recharge skins (their colours, gold foil text, or typefaces) outside those events.
