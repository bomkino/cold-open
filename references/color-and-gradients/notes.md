# Color and gradients

**Show Kay CG-03, CG-08 and CG-09.** The same black under the type looks quieter with an eased falloff. Historical film processes show what happens when color is tied to light and subject. The contrast rule gives the scrim a test.

Use OKLCH for palette roles, OKLab for a straight interpolation path, and convert to the same sRGB output in each renderer. If the result falls outside sRGB, try reducing chroma while holding lightness and hue. Test saturated accents and near-black colors. For a text scrim, hold opacity through the text block, ease the shoulder into the image, then check the composited background under the whole block. Quantize once. Make grain a visibly different control from dithering so turning off texture can preserve a clean fade.

Use WCAG 2.2 AA as the gate for site text and controls. Use the same ratios when checking deck text over plates. Calculate contrast against the actual background under the text, including the hardest bright or dark region. APCA can help choose a weight during review.

| Id | What it is | What to take from it | Source | Seen | Use |
|---|---|---|---|---|---|
| CG-01 | OKLab reference | Interpolate plate colors in OKLab to control perceived lightness along the ramp and test the sRGB conversion against documented reference values. | [OKLab](https://bottosson.github.io/posts/oklab/) | 2026-12-09 | Study only |
| CG-02 | sRGB gamut clipping in OKLab | Pull an out-of-gamut accent inward by chroma before it reaches byte RGB so the output retains its intended hue better than per-channel clipping. | [Gamut clipping](https://bottosson.github.io/posts/gamutclipping/) | 2026-12-09 | Study only |
| CG-03 | Easing Gradients demo | Keep the same opacity behind type and round off the start and end of the fade so its edge stops reading as a stripe. | [Easing Gradients](https://larsenwork.com/easing-gradients/) | 2026-12-09 | Study only |
| CG-04 | CSS Color Level 4 | Make alpha handling explicit when interpolating transparent stops, then gamut-map at the shared sRGB output boundary. | [W3C](https://www.w3.org/TR/css-color-4/) | 2026-12-09 | Study only |
| CG-05 | Bayer ordered dithering | Use an ordered threshold matrix as a repeatable baseline and check smooth dark fields at 400% for its characteristic crosshatch. | [IMPA ordered dithering notes](https://www.visgraf.impa.br/Courses/ip00/proj/Dithering1/ordered_dithering.html) | 2026-12-09 | Study only |
| CG-06 | Blue-noise ramp and threshold examples | Compare a high-frequency threshold mask against ordered dither on the same shallow ramp and keep low-frequency blotches out of the flat area. | [Blue noise examples](https://momentsingraphics.de/BlueNoise.html) | 2026-12-09 | Study only |
| CG-07 | AV1 film grain synthesis notes | Model visible grain separately from banding control and let its strength change by brightness so black and white endpoints stay clean. | [Film grain synthesis](https://norkin.org/research/film_grain/index.html) | 2026-12-09 | Study only |
| CG-08 | Timeline of Historical Colors in Photography and Film | Assign palette jobs by what they color in a scene, such as a tint over the whole frame and a separate accent on particular objects. | [FilmColors](https://filmcolors.org/) | 2026-12-09 | Study only |
| CG-09 | WCAG 2.2 text contrast | Require 4.5:1 for ordinary text or 3:1 for qualifying large text against the composited background, including text laid over an image. | [W3C SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | 2026-12-09 | Study only |
| CG-10 | WCAG 2.2 non-text contrast | Check the picker controls, focus indicators and meaningful graphics against adjacent colors at the documented 3:1 threshold where the criterion applies. | [W3C SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | 2026-12-09 | Study only |
| CG-11 | APCA explainer | Compare light-on-dark and dark-on-light thin type as a visual diagnostic before choosing the weights for night and day. | [APCA](https://git.apcacontrast.com/documentation/APCAeasyIntro.html) | 2026-12-09 | Study only |
