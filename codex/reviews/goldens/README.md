# Golden pages

The catalogue follows forty authored gallery examples across eight fictional films. It includes the four portrait one-sheet leads and examples of documentary access, animation, music video, commercial work, audio drama and game narrative.

Run `node tools/verify-goldens.mjs` from the repository root. For one layout, pass `--case=one-sheet-letter-decision`. The check names the affected layout and saves its actual PNG under `build/goldens/` on a mismatch. It preserves the approved PNGs.

Use the lockfile’s Playwright Chromium on x64 Linux. The catalogue pins the exact bundled browser version. The check uses headless software rendering in sRGB with one raster thread, at a device scale of 1. It decodes the repository’s original JPEG bytes at full size before capture so Chromium has a consistent image source. The native crops, typography and colors come from the gallery proof renderer. The saved PNG preserves the page aspect. The longest edge starts at 896 px and steps down by 32 px as needed for the 500 KB limit. The comparison checks the complete PNG bytes.

After a reviewed visual revision, run with `--update`. Add `--case=LAYOUT` to refresh a single approved page. The update renders and checks the selected set before replacing any baseline. Read the new page at its saved size and review the resulting PNGs with the source change.
