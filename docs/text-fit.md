# Text fit

Load each static preview TTF once with `readFontMetrics(bytes)`. Pass the metrics and a resolved text box to `fitPositionedText(box, metrics)`, or call `fitText(source, box, metrics)` for copy before a slide is resolved. Keep the original copy in `box.text`. Use the returned `lines` for renderers that accept explicit display breaks.

The result reports each line's advance in pixels, the longest line, total height, signed vertical slack in pixels and whole lines, and horizontal and vertical overflow in pixels. Line height uses the box's assigned size and unitless leading. `fits` requires both room in the box and a mapped glyph for every visible code point. The font's missing glyph supplies its approximate width for diagnostics.

The fitter preserves explicit blank lines and wraps at spaces, tabs, and common breakable hyphens and dashes. It consumes spaces used for a soft wrap and adds a visible hyphen when it uses a discretionary hyphen. Long words can break between graphemes. Tracking is in em per visible grapheme. Tabs use eight-space stops.

For display, title, and quote roles, `fitPositionedText` can move a word onto the last line when that line has a single word of up to four graphemes. It keeps explicit breaks, line count, and the assigned box. Set `balance: false` to compare with natural browser wrapping, or pass `balance: true` to `fitText` to request this treatment directly. Renderers that consume the measured lines should keep those breaks.

The reader accepts static TrueType sfnt files with Unicode cmap format 4 or 12 and horizontal metrics. It reads glyph-pair and class-pair positioning in the Latin GPOS kern feature, including pair positioning wrapped by an extension lookup. It falls back to the default script and uses horizontal format 0 legacy kerning when GPOS supplies no pair positioning. Contextual GPOS lookups are skipped. Unsupported font containers and unsupported pair or legacy horizontal kerning formats raise an error.

The measurement uses horizontal advances. Browser shaping can substitute ligatures, apply contextual positioning, or measure glyph ink beyond those advances. The fitter handles composed Latin text and punctuation. Complex scripts, bidirectional layout, script-specific line breaks, size-specific GPOS device adjustments, and alternate language features need a shaping engine. A browser check can compare natural wrap with the unbalanced measurement and separately verify the rendered measured lines.

The placed-text helper reserves 1.25% of the reading width, with a 2 px minimum, before fixing line breaks. Full-size browser proofs found native lines measured 2–10 px wider in five boxes. The reserve addresses that difference without changing the box, its font size or the authored text. The lower-level metrics API still returns raw font advances.
