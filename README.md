# Desert Liquid Glass

Astra child theme and scoped surface styles for the PCWPROPS Design Operating System v1.0. The theme consumes semantic tokens. The host page supplies its content, typography and imagery. Motion is optional.

## Shared theme and site ownership

PCWPROPS maintains this public theme in `PCWProps/core-org-desert-liquid-glass`. The Design Operating System defines the semantic roles. This repository ships the scoped theme CSS, Astra integration and gallery. Cinema Motion provides optional runtime behavior separately.

| Change | Where it belongs |
| --- | --- |
| A reusable new color role | Submit the role for design review, then import the approved stylesheet and check the [public interface](contracts/public-interface.md). |
| A panel, action or gallery fix | Propose a change here with a reproducible, public example and verify all supported modes. |
| Site content, integrations or deployment settings | Keep the configuration in the site's own private project. Pin the theme revision, test in staging and retain the previous package for rollback. |

Use synthetic content and redistributable assets in public examples. Remove private URLs, credentials, customer information and unpublished assets before submitting a report. Theme and appearance attributes select styles only. The host application controls authentication and access.

## Preview and use

Open [the gallery](examples/themes.html) directly in a browser to compare First Light, Morning Haze, Desert Sun, Desert Oasis, Arizona Sky, Desert Nights, Red Rocks and Jane-Aire. The appearance selector currently changes neutral borders. It preserves the selected theme and brand.

For WordPress, use the [child theme directory](desert-liquid-glass/) with Astra installed. For standalone pages, load [dlg.css](desert-liquid-glass/dlg.css) then [panels.css](desert-liquid-glass/panels.css). Copy one section from the gallery. Keep the theme attribute on the scene container and place the heading, copy and action inside the panel. Existing pages without the new selectors retain their styling.

The [public interface](contracts/public-interface.md) describes the supported selectors. Historical [guidelines](guidelines/design-guidelines.md), [styles](styles/style-tokens.md), [colors](styles/color-system.md) and [components](components/component-library.md) remain available for compatibility. Do not mix global legacy resets into the scoped gallery.

## Verify

Run `node --test` and `php -l desert-liquid-glass/functions.php`. CI checks the gallery in Chrome at 320, 768 and 1440 CSS pixels. Review actual imagery, text and focus styles in staging before release.
