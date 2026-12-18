# Brand — Seeker Lottery

Design foundations supplied for the mobile application.

_Status: active. Last updated 2026-11-13._

## Color palette

| Token | Hex | Intended role |
|---|---:|---|
| Ink | `#1B1926` | Dark canvas and primary text |
| Blue | `#3747A6` | Primary action in light mode |
| Gold | `#F2BC57` | Accent and primary action in dark mode |
| Red | `#BF2011` | Destructive and error states |
| Burgundy | `#8C2020` | Deep secondary accent |

The exact swatches are exported from `src/theme/colors.ts`. Supporting neutrals and accessible
on-dark variants live beside them so components never need hardcoded colors. The on-dark blue
is `#7184F6`; the on-dark red is `#EC5A4B`. The original swatches remain unchanged.

### Accessibility pairings

- Ink on white: `17.30:1`
- White on blue: `8.03:1`
- Ink on gold: `9.98:1`
- White on red: `6.12:1`
- White on burgundy: `8.96:1`

Do not use gold as small text on a light surface, or blue, red, or burgundy as small text on
the ink canvas. Those combinations do not meet WCAG AA.

## Typography

- **Display:** Monument Extended
- **Body and controls:** Monument Extended

The family keys and type scale are exported from `src/theme/typography.ts`. The font files are
commercial assets and are intentionally not bundled until licensed mobile files are supplied.
See `assets/fonts/README.md` for the expected integration contract.

Use Monument Extended for all text, including ticket numbers, labels and captions.

## Icons

Use Hicon exclusively, in its outline and bold variants. Outline is the default; bold signals
selection or emphasis. Shared sizes and stroke rules are exported from `src/theme/icons.ts`.
Add only the SVG assets a screen uses under `assets/icons/hicon`.

## Interface rules

- Use the 4 px spacing scale exported from `src/theme/spacing.ts`.
- Use semantic theme tokens in components; never hardcode palette hex values in screens.
- Keep touch targets at least 40 x 40.
- Check every screen in light and dark mode.
- Pair colored controls with their exported `on*` foreground token.
- Use red only for destructive or error meaning.

## Source references

- Monument Extended: Pangram Pangram Foundry.
- Icons: Hicon (`hicon.me`).
