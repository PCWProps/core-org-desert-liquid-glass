# Desert Liquid Glass public interface

- Load the generated `dlg.css` before `panels.css`. Replace generated roles together and compare the file with the approved design export. Never hand-edit a generated color to solve a single-page issue.
- Put `data-dlg-theme` on a `.dlg-scene`. Allowed values are `first-light`, `morning-haze`, `desert-sun`, `desert-oasis`, `arizona-sky`, `desert-nights`, `red-rocks` and `jane-aire`.
- Use `data-dlg-appearance` on the scene or an ancestor for `light`, `dark` or `reduced-contrast`. The source currently shares the dark neutral border with reduced contrast. Omitting the selector uses the theme border.
- Inside the scene, use `.dlg-panel` for readable content and `.dlg-action` on a native link or button. Preserve heading order and visible labels. Keep essential text visible without motion.
- Legacy interfaces remain in `styles/theme.css`, `styles/style.css`, `styles/style-tokens.md`, `styles/color-system.md`, `components/component-library.md` and `guidelines/design-guidelines.md`.
