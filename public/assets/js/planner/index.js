import { namedBeats } from '../copyin/index.js';
import { supplementalPages } from '../copyin/rules.js';
import { allocate, pagePieces } from './fit.js';
import { genres } from './genres.js';
import { answersRules, assignmentRules, slotAliases } from './rules.js';
export { genres, genreRuleCount } from './genres.js';
export { answerRuleCount } from './rules.js';
const individual = new Set(['cover', 'logline', 'character', 'episode', 'pilot', 'synopsis']);
const treatmentFamilies = new Set(['music-video', 'commercial-treatment', 'audio-drama', 'game-narrative']);
const recognizedBeats = new Set(namedBeats);
const lexicalOrder = (a, b) => a === b ? 0 : a < b ? -1 : 1;
function displayPiece(block, beat) {
    const showLabel = block.contextualLabel || Boolean(block.label && beat !== block.beat);
    const text = showLabel && block.label ? `${block.label}\n${block.text}` : block.text;
    return { sourceId: block.id, beat, start: 0, text };
}
function placeGoal(pages, entry, mayAdd) {
    const current = pages.findIndex(page => page.beat === entry.beat);
    if (current < 0 && !mayAdd)
        return;
    if (entry.after === entry.beat)
        return;
    const existing = pages.find(page => page.beat === entry.beat);
    if (!entry.after && existing)
        return;
    if (current >= 0)
        pages.splice(current, 1);
    const after = pages.findIndex(page => page.beat === entry.after);
    const end = pages.findIndex(page => page.beat === 'ask' || page.beat === 'team' || page.beat === 'contact');
    const target = after >= 0 ? after + 1 : end >= 0 ? end : pages.length;
    pages.splice(target, 0, { beat: entry.beat, reason: entry.reason, optional: mayAdd ? false : existing?.optional });
}
function goalsFor(answers, blocks, recipe, genre, focusedTreatment, opening) {
    if (recipe.id === 'one-sheet')
        return [{
                ...recipe.pages[0],
                pieces: blocks.map(block => displayPiece(block, recognizedBeats.has(block.beat) ? block.beat : 'other-notes')),
            }];
    const contents = new Map();
    for (const block of blocks) {
        const beat = recognizedBeats.has(block.beat) ? block.beat : 'other-notes';
        const piece = displayPiece(block, beat);
        if (!piece.text.trim())
            continue;
        const page = supplementalPages.get(beat) ?? beat;
        const collection = contents.get(page);
        if (collection)
            collection.push(piece);
        else
            contents.set(page, [piece]);
    }
    const removed = new Set(genre.remove.map(rule => rule.beat));
    const pages = recipe.pages.filter(page => !page.optional || !removed.has(page.beat) || contents.has(page.beat));
    for (const rule of genre.add)
        placeGoal(pages, rule, true);
    if (answers.hasCast)
        placeGoal(pages, answersRules.cast.yes, true);
    for (const rule of answersRules.room[answers.room])
        placeGoal(pages, rule, true);
    for (const rule of genre.pacing) {
        if (contents.has(rule.beat) || pages.some(page => page.beat === rule.beat && !page.optional))
            placeGoal(pages, rule, contents.has(rule.beat));
    }
    const groups = pages.filter(page => contents.has(page.beat) || (!focusedTreatment && !page.optional));
    const used = new Set(groups.map(page => page.beat));
    const extra = [...contents.keys()].filter(beat => !used.has(beat) && beat !== 'other-notes');
    const ask = groups.findIndex(page => page.beat === 'ask');
    const leftoverPages = extra.map(beat => ({
        beat,
        reason: recipe.spares.find(spare => spare.beat === beat)?.reason ?? assignmentRules.source,
    }));
    groups.splice(ask < 0 ? groups.length : ask, 0, ...leftoverPages);
    if (contents.has('other-notes'))
        groups.push({ beat: 'other-notes', reason: assignmentRules.notes });
    const goals = groups.flatMap(page => {
        const pieces = contents.get(page.beat) ?? [];
        if (!individual.has(page.beat) || pieces.length < 2)
            return [{ ...page, pieces }];
        const related = [];
        let hasPrimary = false;
        for (const piece of pieces) {
            const primary = piece.beat === page.beat;
            if (!related.length || (primary && hasPrimary))
                related.push({ ...page, pieces: [] });
            related.at(-1).pieces.push(piece);
            hasPrimary ||= primary;
        }
        return related;
    });
    if (!opening?.length)
        return goals;
    const rank = (goal) => {
        const position = opening.findIndex((entry) => typeof entry === 'string' ? goal.beat === entry :
            goal.beat === entry.beat && goal.pieces.some(({ text }) => text.includes(entry.cue)));
        return position < 0 ? opening.length : position;
    };
    return goals.sort((a, b) => rank(a) - rank(b));
}
function recommended(ids, available) {
    return available ? ids.find(id => available.includes(id)) ?? available[0] : ids[0];
}
function candidatesFor(beat, layouts, answers, options) {
    const aliases = slotAliases[beat] ?? [];
    const offered = [beat, ...aliases];
    const paper = answers.deckType === 'one-sheet' ? options.paper : undefined;
    const allowed = (layout) => layout.deckTypes.includes(answers.deckType) &&
        layout.paper === paper && (!options.mode || layout.modes.includes(options.mode));
    const withinPictureBudget = (layout) => !paper || options.pictureBudget !== 0 || !countPictureSlots(layout);
    return layouts.flatMap(master => {
        if (!offered.includes(master.beat) || !allowed(master))
            return [];
        if (master.tags.includes('source-needed') && options.preferredMasters?.[beat] !== master.id)
            return [];
        const variants = options.variants?.[master.id] ?? [];
        return [master, ...variants.filter(variant => variant.beat === master.beat && allowed(variant))]
            .filter(withinPictureBudget).map(layout => ({ master, layout }));
    });
}
function preferredIndex(ids, candidate) {
    const index = ids.indexOf(candidate);
    return index < 0 ? ids.length : index;
}
function countPictureSlots(layout) {
    return layout.layers.filter(layer => layer.type === 'image').length;
}
function pictureScore(pictures, hasStills) {
    return hasStills ? (pictures > 0 ? 0 : 1) : pictures;
}
function sortChoices(a, b, beat, genre, answers, preferred, preferredVariant, pictureBudget) {
    const completed = !a.result.rest.length && !b.result.rest.length;
    const explicit = (candidate) => candidate.layout.id === preferredVariant ? 0
        : candidate.layout.id === preferred ? 1 : candidate.master.id === preferred ? 2 : 3;
    const coverPictures = completed && beat === 'cover' && !answers.hasStills
        ? a.pictureSlots - b.pictureSlots : 0;
    const pictureFit = completed && pictureBudget !== undefined
        ? Math.max(0, a.pictureSlots - pictureBudget) - Math.max(0, b.pictureSlots - pictureBudget) ||
            pictureScore(a.pictureSlots, pictureBudget > 0) - pictureScore(b.pictureSlots, pictureBudget > 0)
        : 0;
    return b.result.words - a.result.words ||
        Number(a.result.rest.length > 0) - Number(b.result.rest.length > 0) ||
        pictureFit ||
        (completed ? a.unfilled - b.unfilled : 0) ||
        (completed && (preferred || preferredVariant) ? explicit(a) - explicit(b) : 0) || coverPictures ||
        (completed ? b.specializedCopy - a.specializedCopy : 0) ||
        a.result.distance - b.result.distance ||
        Number(a.layout.beat !== beat) - Number(b.layout.beat !== beat) ||
        preferredIndex(genre.masters.ids, a.master.id) - preferredIndex(genre.masters.ids, b.master.id) ||
        preferredIndex(genre.families.ids, a.master.family) - preferredIndex(genre.families.ids, b.master.family) ||
        pictureScore(a.pictureSlots, answers.hasStills) - pictureScore(b.pictureSlots, answers.hasStills) ||
        lexicalOrder(a.layout.id, b.layout.id);
}
function sortCandidates(beat, pieces, candidates, genre, answers, options) {
    const density = answersRules.length[answers.length].density;
    const preferred = options.preferredMasters?.[beat];
    const preferredVariant = options.preferredVariant?.(beat, pieces);
    return candidates.map(candidate => {
        const result = allocate(candidate.layout, pieces, beat, density, options.fits);
        const specializedCopy = candidate.layout.layers.filter((layer) => layer.type === 'text' &&
            supplementalPages.get(layer.beat) === beat && Object.hasOwn(result.copy, layer.id)).length;
        const unfilled = candidate.layout.layers.filter((layer) => layer.type === 'text' && layer.teaching.minWords > 0 &&
            layer.beat !== 'title' && layer.beat !== 'page-heading' && layer.role !== 'folio' && !Object.hasOwn(result.copy, layer.id)).length;
        return { ...candidate, result, specializedCopy, unfilled, pictureSlots: countPictureSlots(candidate.layout) };
    }).filter(({ master, result, unfilled }) => result.valid && (!master.tags.includes('copy-gated') || unfilled === 0))
        .sort((a, b) => sortChoices(a, b, beat, genre, answers, preferred, preferredVariant, options.pictureBudget));
}
function choicesFor(choices, genre, answers, pictureBudget) {
    const masters = new Map();
    for (const candidate of choices) {
        if (candidate.result.rest.length)
            continue;
        const { master, layout, result } = candidate;
        const reasonParts = [result.words ? `Fits all ${result.words} words.` : layout.purpose];
        if (genre.masters.ids.includes(master.id))
            reasonParts.push(genre.masters.reason);
        else if (genre.families.ids.includes(master.family))
            reasonParts.push(genre.families.reason);
        else if (pictureScore(candidate.pictureSlots, answers.hasStills) === 0)
            reasonParts.push(answersRules.stills[answers.hasStills ? 'yes' : 'no'].reason);
        const selection = { layout, copy: result.copy, reason: reasonParts.join(' ') };
        const group = masters.get(master.id);
        if (group) {
            if (layout.id === master.id)
                group.base = selection;
            else
                group.variants.push(selection);
        }
        else {
            masters.set(master.id, {
                ...selection, master, base: layout.id === master.id ? selection : undefined,
                variants: layout.id === master.id ? [] : [selection],
            });
        }
    }
    const groups = [...masters.values()];
    const selected = groups.slice(0, 3);
    if (pictureBudget !== undefined && answers.hasStills) {
        const hasPicturePair = (choice) => [choice.base, ...choice.variants].some((option) => option && countPictureSlots(option.layout) > 1);
        const manualPair = groups.find(hasPicturePair);
        if (manualPair && !selected.some(hasPicturePair))
            selected.push(manualPair);
    }
    return selected;
}
function retarget(pieces, beat, blocks) {
    return pieces.map(piece => {
        const block = blocks.get(piece.sourceId);
        if (block?.label && piece.text === block.text && piece.start === 0)
            return displayPiece(block, beat);
        return { ...piece, beat };
    });
}
export function planDeck(answers, blocks, layouts, options) {
    if (options.recipe.id !== answers.deckType)
        throw new Error('Choose a recipe for this type of deck.');
    const profile = genres.find(value => value.id === answers.genre);
    if (!profile)
        throw new Error('Choose a supported genre.');
    const genre = profile;
    const pages = [];
    const warnings = [];
    const lookup = new Map(blocks.map(block => [block.id, block]));
    const suppliedPages = new Set(blocks.map(({ beat }) => supplementalPages.get(beat) ?? beat));
    const focusedTreatment = layouts.some(({ family, beat, deckTypes }) => treatmentFamilies.has(family) && suppliedPages.has(beat) && deckTypes.includes(answers.deckType));
    const goals = goalsFor(answers, blocks, options.recipe, genre, focusedTreatment, options.opening);
    const candidates = new Map();
    let pictureBudget = options.pictureBudget;
    const forBeat = (beat) => {
        if (!candidates.has(beat))
            candidates.set(beat, candidatesFor(beat, layouts, answers, options));
        return candidates.get(beat) ?? [];
    };
    // Reserve a pair for a complete comparison with required copy or at least two companion fields.
    const pairedGoal = pictureBudget !== undefined && pictureBudget >= 2 ? goals.find((goal) => sortCandidates(goal.beat, goal.pieces, forBeat(goal.beat).filter(({ master }) => master.tags.includes('paired-pictures')), genre, answers, options).some(({ master, pictureSlots, result, specializedCopy }) => pictureSlots === 2 && !result.rest.length && (master.tags.includes('copy-gated') || specializedCopy >= 2))) : undefined;
    let reservedPictures = pairedGoal ? 2 : 0;
    function paginate(goal, firstOnly = false) {
        let pieces = goal.pieces;
        let beat = goal.beat;
        let reason = goal.reason;
        let continuation = false;
        do {
            const pageBudget = pictureBudget === undefined ? undefined : Math.max(0, pictureBudget - reservedPictures);
            const pageOptions = { ...options, pictureBudget: pageBudget };
            let exact = sortCandidates(beat, pieces, forBeat(beat), genre, answers, pageOptions);
            if ((!exact.length || (pieces.length && !exact[0].result.words)) && pieces.length && beat !== 'other-notes' && !firstOnly) {
                const notePieces = retarget(pieces, 'other-notes', lookup);
                const fallback = sortCandidates('other-notes', notePieces, forBeat('other-notes'), genre, answers, pageOptions);
                if (fallback[0]?.result.words) {
                    beat = 'other-notes';
                    reason = assignmentRules.other;
                    pieces = notePieces;
                    exact = fallback;
                }
            }
            const winner = exact[0];
            if (!winner || (pieces.length && !winner.result.words && !firstOnly)) {
                const warning = winner
                    ? `The supplied ${goal.beat} copy cannot fit a slot at this type size and stays in the plan.`
                    : `The library has no usable layout for ${goal.beat}.`;
                warnings.push(warning);
                pages.push({
                    id: `page-${pages.length + 1}`, beat: goal.beat, reason: `${reason} ${warning}`,
                    held: firstOnly ? [] : pieces, options: [], copy: {}, placements: [],
                });
                return firstOnly ? pieces : [];
            }
            const exactPage = pagePieces(pieces, winner.result.placements);
            const viable = sortCandidates(beat, exactPage, forBeat(beat), genre, answers, pageOptions);
            const ranked = choicesFor(viable, genre, answers, pageBudget);
            const selected = ranked[0];
            const chosen = viable.find(candidate => candidate.layout.id === selected.layout.id) ?? winner;
            // Alternate layouts must hold these same pieces, so switching choices never moves copy onto another page.
            pages.push({
                id: `page-${pages.length + 1}`, beat, reason: continuation ? `${reason} ${assignmentRules.continuation}` : reason,
                held: [], layout: selected.layout, masterId: selected.master.id, options: ranked,
                copy: selected.copy, placements: chosen.result.placements,
            });
            if (pictureBudget !== undefined)
                pictureBudget = Math.max(0, pictureBudget - chosen.pictureSlots);
            pieces = winner.result.rest;
            continuation = true;
            if (firstOnly)
                return pieces;
        } while (pieces.length);
        return [];
    }
    for (const goal of goals) {
        if (goal === pairedGoal)
            reservedPictures = 0;
        if (goal.beat !== 'one-sheet') {
            paginate(goal);
        }
        else {
            const overflow = paginate(goal, true);
            if (overflow.length) {
                warnings.push('Some writing needs continuation pages after the one-sheet.');
                paginate({ beat: 'other-notes', reason: assignmentRules.oneSheet, pieces: retarget(overflow, 'other-notes', lookup) });
            }
        }
    }
    const used = new Set(pages.map(page => page.beat));
    return {
        pages,
        spares: options.recipe.spares.filter(spare => !used.has(spare.beat)),
        palette: recommended(genre.palette.ids, options.paletteIds),
        pair: recommended(genre.pair.ids, options.pairIds),
        warnings, blocks,
    };
}
