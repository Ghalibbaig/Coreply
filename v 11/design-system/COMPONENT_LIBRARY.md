# CoReply Component Library

## Existing primitives
- `components/atoms/Button.tsx`
- `components/atoms/Input.tsx`
- `components/atoms/Select.tsx`
- `components/atoms/Card.tsx`
- `components/atoms/Modal.tsx`
- `components/atoms/Tabs.tsx`
- `components/atoms/Badge.tsx`
- `components/atoms/IconButton.tsx`
- `components/atoms/DropdownMenu.tsx`
- `components/atoms/Tooltip.tsx`
- `components/atoms/Table.tsx`
- `components/atoms/Skeleton.tsx`
- `components/layouts/foundation/PageShell.tsx`
- `components/layouts/foundation/AppShell.tsx`
- `components/layouts/foundation/AsyncStateFrame.tsx`

## Usage
Prefer these primitives for new UI. Add variants only when the product has a repeatable use case.

## Button
Variants: primary, secondary, outline, ghost, danger, success.
Sizes: xs, sm, md, lg, xl.

## Card
Variants: default, raised, outline, ghost.
Padding: none, sm, md, lg.

## Modal
Use Radix modal behavior, tokenized widths, semantic headings, focus trapping, escape handling, and backdrop dismissal only when non-persistent.

## Tabs
Use underline for page tabs, segment for compact state controls, and pill for strong top-level choices.

## Chat and voice
Add `ChatMessage` and `VoiceStatus` primitives before page-specific implementations. Keep message bubbles, typing indicators, captions, call states, and controls in one module.

