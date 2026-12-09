# Foundations review

The grid overlay shows twelve equal columns, an even fine grid, and labeled sizes at full canvas width. The proof uses three sizes of one real film’s writing in day and night. [Contact sheet](contact.jpg)

| Line | Round 1 | Round 2 | Evidence |
|---|---:|---:|---|
| Edges | 5 | 5 | The 80 px edges, column divisions and baseline marks align. |
| Rhythm | 4 | 4 | The stat and quote leave space around the long reading sample. |
| Type | 4 | 4 | A short line in the L logline was removed by setting deliberate phrase breaks without changing type size. |
| Finish | 4 | 4 | The family names and samples resolve from the bundled font files. |
| Soul | 3 | 3 | A grid specimen exposes typography and mechanics. It does not make a film-specific design argument. |
| The whole | 4 | 4 | The order makes it possible to compare the writing scale by scale. |

The independent critic answered no to the executive test on this technical proof. A grid at the start, identical two-column examples and a prominent runtime gave it away. Evidence for the executive test comes from the film deck reviews.

- The critic flagged the difference between aperture alignment and source crop. `placeImage` now computes both source and target geometry for all renderers, with an asymmetric contain test.
- The critic flagged optional measured lines. The browser preview and PowerPoint use explicit measured lines when a slot fits. The engine record retains the authored text.
- The critic flagged the meaning of picture backgrounds. A full-bleed image is the first canvas-sized image layer, with type and any scrim in later layers. [Layout decision](../../../docs/decisions/0004-layout-schema.md)
