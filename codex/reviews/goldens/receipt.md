# Golden capture verification

10 December 2026. Bundled Chromium 159.0.8154.6 on Linux x64.

- The first capture saved forty PNGs across eight films. Separate normal runs matched every file byte for byte and the approved SHA-256 digests stayed the same.
- The PNGs total 9,773,949 bytes. The largest is 492,573 bytes and the long edges range from 672 to 896 px.
- In an isolated copy, moving the US Letter decision sheet’s title by one 5 px native grid step changed 5,041 output pixels. The verifier exited with status 1, named the page and wrote the changed PNG for review. The baseline digest stayed the same. Restoring the layout made the same check pass.
