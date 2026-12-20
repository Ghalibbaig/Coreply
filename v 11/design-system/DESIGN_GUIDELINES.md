# CoReply Design Guidelines

## Visual direction
CoReply uses a restrained professional SaaS visual language: clear hierarchy, purposeful whitespace, subtle depth, and stable purple/blue brand accents.

## Color
- Use semantic tokens: `app`, `surface`, `surface-raised`, `bg-subtle`, `bg-muted`, `fg-*`, `border-*`, and `state-*`.
- Primary actions use `primary-600` with `primary-700` hover and `primary-800` active states.
- Purple is a product accent, not a default background or decorative glow.
- Success, warning, error, and info states use semantic state colors.

## Typography
- Plus Jakarta Sans is the canonical UI font.
- Use `12/16`, `14/20`, `16/24`, `18/28`, `20/30`, `24/32`, `30/36`, and `36/40` size/line-height steps.
- Page titles: 20-24px semibold.
- Section titles: 16-18px semibold.
- Body: 14-16px.
- Labels: 11-12px semibold/uppercase when appropriate.

## Spacing
Use the 4px base scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96.

## Radii
- Controls: 8-12px.
- Cards: 12-16px.
- Large surfaces/modals: 20-24px.
- Pills and avatars: full radius.

## Elevation
- `elev-1`: low cards and tables.
- `elev-2`: raised cards and dropdowns.
- `elev-3`: drawers and floating panels.
- `elev-4`: modals.

## Interaction
Every interactive component must define normal, hover, active, focus, disabled, and loading behavior.

## Accessibility
- 44px minimum touch targets on mobile.
- Visible keyboard focus.
- Semantic labels and ARIA relationships.
- 4.5:1 text contrast for normal text where possible.
- No motion-only feedback.

