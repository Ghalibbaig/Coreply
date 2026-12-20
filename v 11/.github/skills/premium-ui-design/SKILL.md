# Premium UI Design

## Purpose
Apply a coherent, premium SaaS visual system across CoReply.

## Required sources
- `design-system/DESIGN_GUIDELINES.md`
- `design-system/DESIGN_TOKENS.md`
- `design-system/COMPONENT_LIBRARY.md`
- `styles/tokens.css`
- `tailwind.config.cjs`

## Design principles
- Minimal, calm, and product-focused.
- Strong hierarchy through size, weight, and spacing instead of heavy decoration.
- One clear primary action per view.
- Use whitespace intentionally; avoid oversized cards and excessive nested borders.
- Prefer subtle elevation: `elev-1` for cards, `elev-2` for raised surfaces, `elev-3` for overlays.
- Default radius: controls/cards use 8-16px; large shells use 20-24px.
- Preserve brand purple/blue as a focused accent.

## Implementation workflow
1. Use existing atoms/layouts.
2. Add only semantic token-backed Tailwind classes.
3. Replace arbitrary spacing/radii/shadows with token scales.
4. Verify hover, active, focus, disabled, loading, empty, error, and dark states.
5. Inspect 320px, 390px, tablet, laptop, and desktop widths.

## Never
- Add new hardcoded brand colors or repeated shadow/radius literals.
- Add decorative glass panels or excessive gradients.
- Create duplicate icon, card, modal, tab, or button implementations.
- Change business logic to compensate for visual drift.

