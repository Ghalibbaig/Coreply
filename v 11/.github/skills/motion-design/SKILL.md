# Motion Design

## Purpose
Provide consistent, accessible motion across CoReply.

## Technology
Use existing Framer Motion and CSS/Tailwind animation utilities. Do not add another animation dependency.

## Timing
- Micro-interactions: 120-180ms.
- Controls/modals/dropdowns: 180-220ms.
- Page and drawer transitions: 220-300ms.
- Avoid delays over 300ms except stateful skeleton/loading feedback.

## Easing
- Use ease-out for entrances and affordances.
- Use ease-in-out for state changes.
- Avoid repeated spring effects for routine UI.

## Implementation
- Animate transform and opacity first.
- Keep layouts stable; avoid animating height/width when transform is sufficient.
- Buttons: subtle 1-2% scale or translate feedback.
- Cards: 1-2px lift at most.
- Modals: fade plus 8px or less of movement.
- Chat messages: fade/slide 6-12px.
- Voice: animate only live activity; return to a static state immediately when idle.
- Respect `prefers-reduced-motion`.

