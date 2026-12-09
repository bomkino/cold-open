# Layout schema

A master owns the reading order, the rationale and its allowed variant axes. Each text slot carries a beat, a word budget, an example and guidance. Image layers carry crop direction and a focal point. [Layout schema](../../library/schema/layout.schema.json)

The engine receives content by slot ID and returns positioned boxes in pixels. Exporters keep that geometry. Adding a layer kind requires support in all three renderers, and a variant needs the same checks as its master.

Image alignment and vertical anchoring place the aperture inside its grid cell. The focal point controls the pixels shown in that aperture. `placeImage` gives all three renderers the displayed rectangle and the source crop. A full-bleed image is the first canvas-sized image layer, below the remaining elements. Its reading area needs a solid text surface or enough scrim contrast for the chosen picture.

Measured wrapping can be carried to a renderer as explicit lines while the source text stays in the box record. Browser and office text centering still depend on their font engines.
