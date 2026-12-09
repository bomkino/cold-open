function frameBeat(frame, layout) {
    if (/character|portrait|close-face/u.test(frame.id))
        return 'character';
    if (/style-frame|motion/u.test(frame.id))
        return 'style-frame';
    return layout.beat;
}
/** Choose fictional sample art. Uploaded pictures keep the filmmaker's file order. */
export function assignSampleArt(layout, pictures, { preferred, used = new Set() } = {}) {
    const available = [...new Map(pictures.map((picture) => [picture.src, picture])).values()];
    const frames = layout.layers.filter((layer) => layer.type === 'image');
    const master = layout.id.split('.')[0];
    const assigned = {};
    for (const [index, frame] of frames.entries()) {
        const beat = frameBeat(frame, layout);
        const priority = (picture) => {
            if (index === 0 && picture.src === preferred)
                return 0;
            if (picture.standIn)
                return 8;
            const repeated = used.has(picture.src);
            if (picture.layout === master && picture.slot === frame.id)
                return repeated ? 4 : 1;
            if (picture.beat === beat)
                return repeated ? 4 : 2;
            if (picture.beat === 'cover')
                return repeated ? 7 : 6;
            return repeated ? 5 : 3;
        };
        const apertureDistance = (picture) => Math.abs(Math.log(picture.width / picture.height / frame.aspect));
        available.sort((a, b) => priority(a) - priority(b) || apertureDistance(a) - apertureDistance(b));
        const picture = available.shift();
        if (picture)
            assigned[frame.id] = picture;
    }
    return assigned;
}
