# Design

- **Two tones:** black `#000` and soft white `#f5f5f7`, alternating by section. Text is `#1d1d1f` on light and `#f5f5f7` on dark, with grey `#86868b` and `#6e6e73` for secondary text. One accent, `#2d6bff`, used for actions only. Other colour comes only from light in the visuals.
- **Type:** Inter Tight for headings (tight tracking, large) and Inter for body text.
- **Visuals are code:** the WebGL particle film, the canvas star map, the game, and covers drawn from each repo's name and commit activity. No stock video, no image assets apart from the social card.
- **Performance budget:**
  - main JS under 30 KB gzipped;
  - the film starts after the first paint;
  - 40k particles on desktop and 16k on phones, at pixel ratio 1.5 or less;
  - the film drops to 55% of particles if frames go over 20 ms;
  - every canvas pauses when off screen;
  - the guard model (4.5 MB plus the ONNX runtime) loads only when someone uses it.
- **Accessibility:**
  - a skip link, real headings and a text name under the film;
  - reduced motion shows a still page;
  - the game works with the keyboard (Space);
  - live regions for results;
  - focus is always visible.
