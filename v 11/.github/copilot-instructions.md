# CoReply UI Implementation Rules

- Follow the canonical design system in `design-system/` and existing semantic tokens in `styles/tokens.css`.
- Use `components/atoms` and `components/layouts` before creating a page-specific primitive.
- Use Tailwind semantic classes (`surface`, `fg-primary`, `border-default`, `primary-*`, `state-*`) instead of arbitrary hex/RGB values.
- Use the existing tokens for spacing, radii, shadows, typography, z-index, and motion. Do not invent one-off values.
- Preserve React, TypeScript, Vite, Tailwind, Radix, Framer Motion, and existing business/API behavior.
- Use `Button`, `Input`, `Card`, `Modal`, `Tabs`, `Badge`, `DropdownMenu`, `Tooltip`, `Skeleton`, `Table`, `PageShell`, and `AppShell` for standard UI.
- Keep new components small, typed, accessible, keyboard-operable, and responsive.
- Use 150-200ms for normal interactions and 200-300ms for larger transitions.
- Use transform and opacity for animation; respect `prefers-reduced-motion`.
- Do not add glassmorphism, neon gradients, oversized rounded corners, excessive shadows, or decorative gradients.
- Preserve purple branding as an accent, not a visual noise pattern.
- Before finishing UI work, run the smallest relevant build/typecheck and inspect desktop and mobile overflow.

