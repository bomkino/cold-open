# Cold Open layout guide

Start with a page that gives the reader a reason to turn. Follow a quiet picture with a voice or a decision. Follow a statement with a scene or detail the audience can see. Keep dense material in readable paragraphs and use a continuation when a passage needs more room.

## Choose from the material

- **Read the page alone.** The first thing you notice should be particular to that film or to the decision on the page. A visible gap can delay a reply, separate one status from another, or hold the room after the action. Give every gap a job.
- **Read the sequence.** Alternate long and short measures, pictures and voices, tension and quiet. Carry a margin, object, or color across a cut when the next page changes what it means. When the same heading, rule, and paragraph keep turning up, find a different composition for the next beat.
- **Cover.** Pick the detail the film actually has. A restrained title card can carry a strong name. A place, object or group needs an original still that earns the frame. Use a text-led cover until you have the picture.
- **Opening pages.** Give the premise, point of view and early obstacle their own beats. An episode pitch can show the series engine soon after the audience understands the pilot. A documentary can establish access and ethics before moving into story.
- **Type and images.** Choose S for dense reading, M for a room or a shared screen and L for projection. Keep a face clear of type. Use one grade per deck and a different still for each new idea.
- **Variants.** Open the original, then compare the variants that fit your copy. A different aperture can protect a subject, a wider measure can hold a longer sentence, and a mirrored frame can put a look or movement in the right direction. Keep the variant when the source material gives it a job.
- **Before handing over.** Read the deck at thumbnail size and at full width. Check word fit, attribution, status of roles and permission to use every picture. Look at the PowerPoint import on the platform you will use.

## Families

| Family | What the reader needs | Start with | Example |
|---|---|---|---|
| Covers | A title and one thing they can remember about this film. | [Room and threshold](../library/layouts/covers/cover-room-and-threshold.json) when a place has a clear point of entry. | [Rendered page](../codex/reviews/bank/examples/covers.jpg) |
| Openers | A voice, premise or fact that makes the rest worth reading. | [One sentence](../library/layouts/openers/logline-quiet.json) when the logline stands on its own. | [Rendered page](../codex/reviews/bank/examples/openers.jpg) |
| Story | A clear sequence of choices and consequences. | [Synopsis in one movement](../library/layouts/story/synopsis-continuous.json) for a continuous arc, or [The last action](../library/layouts/story/synopsis-direct-sequence.json) when a final action deserves a hard cut. | [Rendered page](../codex/reviews/bank/examples/story.jpg) |
| People | Who wants what and why someone else makes it harder. | [Character across the table](../library/layouts/people/character-in-relation.json) for a portrait and the person’s choice. | [Rendered page](../codex/reviews/bank/examples/people.jpg) |
| World and look | Rules of the place, point of view, light and material. | [A place before people](../library/layouts/world-look/place-before-people.json) when one still can establish the world. Use [How the room works](../library/layouts/world-look/world-how-the-room-works.json) for a place or rule you can describe in the writing, and [Tone in one action](../library/layouts/world-look/tone-in-one-action.json) for a short direction an actor or editor can use. | [Rendered page](../codex/reviews/bank/examples/world-look.jpg) |
| Sound | What the audience hears and which change matters. | [Sound after the cut](../library/layouts/sound/sound-after-picture.json) when what you hear outlasts the image. | [Rendered page](../codex/reviews/bank/examples/sound.jpg) |
| Facts and ask | Information the reader needs to make a decision. | [The ask](../library/layouts/facts-ask/ask-with-room.json) for the request and what can happen next. Give each reference its own purpose when comparing [three](../library/layouts/facts-ask/comparison-three-choices.json), [four](../library/layouts/facts-ask/comparison-four-uses.json), or [six](../library/layouts/facts-ask/comparison-six-register.json) works. | [Rendered page](../codex/reviews/bank/examples/facts-ask.jpg) |
| Documentary | Who can speak, who has permission and what the records show. | [The permissions boundary](../library/layouts/documentary/access-and-limit.json) beside [How participation works](../library/layouts/documentary/ethics-with-space.json). | [Rendered page](../codex/reviews/bank/examples/documentary.jpg) |
| Festival and grant | The original application request and a complete response. | [Festival field](../library/layouts/festival-grant/festival-with-field.json), including the organizer’s requested wording. | [Rendered page](../codex/reviews/bank/examples/festival-grant.jpg) |
| Series | How the pilot and recurring story differ, and how they support each other. | [What resets each week](../library/layouts/series/series-engine-turn.json), followed by an episode that proves it. | [Rendered page](../codex/reviews/bank/examples/series.jpg) |
| Animation | How a designed world moves and what its materials make possible. | [One style frame in action](../library/layouts/animation/style-frame-action.json) and a drawing you have permission to show. | [Rendered page](../codex/reviews/bank/examples/animation.jpg) |
| Proof of concept | What you can make now and what it will demonstrate. | [What the short will prove](../library/layouts/proof/a-testable-scene.json) for a scene with a specific test. Use [Two studies, one next test](../library/layouts/proof/proof-two-lighting-studies.json) to attach each observation to its image and state the decision it supports. | [Rendered page](../codex/reviews/bank/examples/proof.jpg) |
| One-sheet | A short premise, project facts, the ask and a way to reply. | [Pitch on one page](../library/layouts/one-sheet/one-sheet-spine.json). Keep fuller copy in companion pages. | [Rendered page](../codex/reviews/bank/examples/one-sheet.jpg) |
| Spares | Room to edit, an appendix, or a pause between sections. | [Your other notes](../library/layouts/spares/notes-for-the-maker.json) for recoverable copy, and [A clean break](../library/layouts/spares/divider-plain.json) for a real section change. | [Rendered page](../codex/reviews/bank/examples/spares.jpg) |
| Wildcards | One deliberate move that makes the reader experience something about the film. | Look for a master whose written reason matches the actual scene or material. Skip it if the source could not support the gesture. | [Rendered page](../codex/reviews/bank/examples/wildcards.jpg) |

[Master wall](../codex/reviews/bank/master-wall.jpg) · [One hundred retained variants](../codex/reviews/bank/variants-wall.jpg)

## Read a master

Each file names a beat, explains the composition, gives a use and an avoid case, suggests neighboring pages, and records what it tries to teach. This is the reason the layout exists. The slot data gives minimum and maximum words, example copy and a caveat. An expansive variant can hold more of the same thought without reducing the type.

Optional slots can stay visually empty with `hideWhenEmpty`. The slot keeps its example and teaching notes in the library and appears in the deck when the writer supplies its copy.

To add a master, set its boxes in 10 px grid units, put its layers in reading order, use type and color roles, and verify every scale. A picture cell meets the grid; the aperture inside it keeps the intended film ratio. Set a focal point, and reserve `contain` for records, maps, posters and drawings that lose meaning when cropped. See the [layout schema](../library/schema/layout.schema.json) and [working example](../library/examples/layout.json).
