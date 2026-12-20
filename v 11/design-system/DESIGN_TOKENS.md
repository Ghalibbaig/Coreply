# CoReply Design Tokens

Canonical runtime tokens are in `styles/tokens.css`. Tailwind aliases are in `tailwind.config.cjs`. TypeScript aliases are in `lib/designSystem/tokens.ts`.

## Canonical order
1. CSS custom properties in `styles/tokens.css`
2. Tailwind aliases
3. TypeScript aliases
4. Component implementation

Do not add hardcoded values to component code when a matching token exists.

## Core groups
- Brand: primary, secondary, accent, channels
- Semantic: success, warning, error, info
- Surfaces: app, surface, surface-raised, bg-subtle, bg-muted
- Text: fg-primary, fg-secondary, fg-muted, inverse
- Borders: border-default, border-strong
- Typography: font-sans, font-mono, font-size, line-height
- Spacing: space-0 through space-24
- Radii: sm through full
- Shadows: sm, md, lg, elev-1 through elev-4
- Motion: duration-fast/base/slow and transition timing
- Z-index: appHeader, nav, popover, drawer, modal, toast

