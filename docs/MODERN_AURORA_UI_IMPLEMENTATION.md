# OCTO AI — Modern Aurora Overview and Theme Menu (development)

## Design goal

Implements the user's approved 28 November 2026 screenshots/mockups as a restrained, usable mobile-first upgrade. The actual application already has a real Octo hero illustration at `web/assets/studio-hero.webp`; this change **reuses that asset**, rather than replacing it with an AI-generated screenshot. The result is live HTML/CSS/JS, not an image or pre-rendered GIF.

## What changed

- The Android browser's plain native theme select is replaced by a floating glass-style palette picker with five real choices: Aurora, Plasma, Solar, Ocean and Forest.
- Each option includes a colored swatch, plain-language description and accessible selected state.
- The chosen palette is saved through the existing `octo_palette` preference and used by the existing `data-palette` CSS system. The prior select remains visually hidden for backwards-compatible state.
- Buttons support pointer and keyboard activation; Escape/Tab/outside tap dismiss the menu. Expanded state and selected state are reflected via ARIA.
- The Overview hero gains a small slow bob for the existing Octo art, soft CTA pulsing and gently shifting dotted highlight.
- Tool cards gain a subtle sheen on non-mobile layouts. `prefers-reduced-motion: reduce` stops all new animation.
- No changes to accounts, provider workflows, data processing, documents, backend API, models, Android signing or release metadata.
- Updates canonical `ai-octopus-v2/web` and the three synchronized `app`, `docs` and `online` mirrors.

## Test plan

Run `cd ai-octopus-v2 && npm test && npm run web:check && npm run web:build`.

Manual Android/browser acceptance:
1. Launch Overview, open Aurora selector, verify a readable floating panel of five choices without clipping.
2. Switch through all five themes; refresh/reopen; confirm the selected theme persists.
3. Press Escape, tab through the controls, tap outside; verify the picker closes and focus remains visible.
4. Confirm Overview action buttons, document tools, account button and mobile navigation work unchanged.
5. Confirm the hero moves subtly without flicker, text remains legible, and the page scrolls smoothly.
6. Enable Android **Remove animations** or browser `prefers-reduced-motion: reduce`; confirm floating/glow/sheen stop.
7. Verify light mode and a narrow phone layout. Compare screenshots to approved design intent.

**Unverified:** This branch does not claim physical Android UX testing, real-device performance, or production deploy. The generated visual mockup was design inspiration; individual gradients and layout proportions are adapted to existing app structure.

**Release safety:** Draft PR only. Do not merge, tag, deploy or publish without explicit user approval.
