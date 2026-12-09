# Canva adapter

**Unverified at run time.** The adapter is checked against `@canva/design` 3.0.0 and `@canva/asset` 2.4.0. The repository uses only their TypeScript declarations. The fixtures use local SDK-shaped callbacks and exercise every deck type.

`lookupCanvaFonts(slides, searchFonts)` reads the paginated search results for each distinct family and returns a synchronous font lookup. It matches the family name and requested upright weight. A missing match stops conversion with the slide and element ID so a caller can resolve the face explicitly.

`planCanvaPage(slide, { fontRef, imageDataUrl })` produces plain data in the engine's pixel coordinates and layer order. `materializeCanvaPage(plan, createRichtextRange)` attaches a fresh richtext range and returns the typed `addPage` payload. `buildCanvaPage(slide, options)` combines both steps. The image callback receives the asset and a source rectangle in image pixels. It supplies a prepared base64 image data URL for that rectangle. A matching inline source can pass directly through when the full image is visible. Image preparation and any asynchronous reads belong to the caller.

`createCanvaPageQueue(addPage)` returns an enqueue function for the editor session. It serializes batches and counts each attempt toward the documented limit of ten requests per ten seconds. It retries only `rate_limited` errors, up to two times per page, after a ten-second pause. Progress reports pages added and retries. A failed batch exposes confirmed pages and the original error in `CanvaPageQueueError`. Check the editor before resuming after a timeout because the service may already have created the affected page. [Canva addPage API](https://www.canva.dev/docs/apps/api/latest/design-add-page/)

## What differs in Canva

- Richtext preserves paragraph breaks and uses the shared size in pixels and spacing in em. Canva controls line wrapping and text height. Center and bottom anchors use the engine's measured line count when available and the explicit line breaks otherwise. Start and end alignment follow Canva's paragraph direction.
- Cover images use the engine's focal crop before insertion. Contained images keep their aspect ratio and focal placement. Empty picture slots use editable drop-target shapes.
- Opaque shapes are native paths. Thin rules keep their visible width and height inside a shape element at least 8 px wide and high. Translucent shapes use inline SVG image elements to preserve the alpha over underlying layers. Image controls edit the result. Solid rectangles and ellipses retain native shape controls.
- Gradients travel as prepared image plates. Tables and locking are unavailable through the pinned `addPage` element types. Page insertion uses Canva's selected-page behavior because the pinned call takes no insertion index.

## Checks inside Canva

Runtime verification still needs to check page insertion order and custom dimensions on fixed designs. Compare text wrapping, font weight, spacing and vertical placement with the HTML preview. Check exact font availability and editability from a free account. Check layer order, thin paths, drop targets, image cropping, SVG alpha and replacement behavior. Check the rate-limit code and retries on a long batch. Review a public template link in a free account before treating any template as verified.
