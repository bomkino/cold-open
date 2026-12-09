# Layout schema

A master owns the reading order, the rationale and its allowed variant axes. Each text slot carries a beat, a word budget, an example and guidance. Image layers carry crop direction and a focal point. [Layout schema](../../library/schema/layout.schema.json)

The engine receives content by slot ID and returns positioned boxes in pixels. Exporters keep that geometry. Adding a layer kind requires support in all three renderers, and a variant needs the same checks as its master.
