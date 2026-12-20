# CoReply Animation Guidelines

## Durations
- Fast controls: 120ms.
- Standard hover/focus/press: 150-180ms.
- Dropdowns/modals/cards: 200-260ms.
- Drawers/pages: 240-300ms.

## Transform principles
- Use `opacity` and `transform`.
- Buttons: scale 0.98 or 1-2px movement.
- Cards: 1-2px lift.
- Modals: fade plus 8px or less movement.
- Chat: fade plus 6-12px slide.
- Voice: activity-only animation and static idle state.

## Existing technology
Use Framer Motion for React-level transitions and CSS/Tailwind keyframes for repeated states.

## Reduced motion
Disable or reduce animation to 0.01ms and avoid iterative motion under `prefers-reduced-motion`.

