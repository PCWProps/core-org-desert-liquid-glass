# Desert Liquid Glass manifest

See [shared theme and site ownership](README.md#shared-theme-and-site-ownership) before changing this distribution. Pin the selected revision in each consuming site and keep site-specific configuration separate.

- The PCWPROPS Design Operating System v1.0 defines semantic roles. This repository packages their theme implementation.
- The Astra child theme lives in [desert-liquid-glass](desert-liquid-glass/). Its PHP constant and stylesheet header govern that package version.
- The root VERSION tracks the repository release independently. Legacy files and archives are retained for compatibility.
- See [public interface](contracts/public-interface.md) and [gallery](examples/themes.html). No bundled motion engine or external font request is required for the gallery.
