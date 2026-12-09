# Sample film looks

Match across a sequence with the camera position, exposure and wardrobe described below. Prompts and slot assignments live in [prompts.json](prompts.json).

## Prompt and selection

Describe a moment already happening. Give a person a reason to look toward someone, finish a task, or turn away. Set the camera at a believable height and leave part of the scene outside the frame. Choose one dominant light source and keep detail in its falloff. A distinct object or material can carry the accent. Use neutral whites and grays, believable skin, and local warmth where the light actually falls. Review the brightest surfaces and the face at full size. Replace a frame with a fresh generation if the whole image has an amber or yellow cast.

## Native frames

Match `layout` and `slot` to find a master prompt. Match `film` as well for a sample prompt. The `ratio` is the master image slot’s requested width divided by height. A `fallbackAsset` names an existing preview still and the manifest records its actual pixel dimensions. Request each native frame as a fresh edge-to-edge image. The only processing after generation is a plain resize and a JPEG save.

The reveal frame for a line before the source asks for 3.45:1. All eight sample prompts and the master prompt keep that request. The material cover also has a 3.45:1 arrangement with its own `variantPrompts` entry. [Reveal layout](../layouts/wildcards/wild-a-line-before-we-see.json) · [Material cover](../layouts/covers/cover-change-of-material.json)

The image tool returned 3:1 after a fresh attempt. Each affected prompt records an allowable 3:1 composition under `nativeAlternate`. Both formats call for a complete composition at their own ratio. The manifest has no approved JPEG for either ratio. [Run log](../../codex/STATE.md) · [Image manifest](manifest.json)

## The Pool at Six

Present day, late fall. One predawn shift through the first bus. A municipal indoor pool in its last hours. Worn ivory tile, an old pump room and a narrow bus shelter just outside.

Cool blue through high windows and missing sections in the fluorescent reflections. One tungsten bulb warms the utility jamb and nearby tile. Use flat first light at the bus shelter. Marine teal water, worn ivory and dull stainless steel. Yellow is local to the utility light or Rory’s towel.

28 mm at the deck edge for place, 50 mm low for action and ordinary things, 65 mm at the bus shelter. Fine natural grain, soft highlight rolloff, detail held in the water.

- Pool cleaner, 58, sturdy with broad shoulders. Short dark hair graying at the temples, navy work trousers, faded blue utility shirt with neatly turned cuffs.
- Brother and upholstery teacher, 51, solid with a soft middle. Close curly gray hair, plain dark blue trunks, old steel wristwatch.
- Lifeguard, 19, lanky. Short springy black hair, muted red lifeguard sweatshirt without lettering, yellow towel.
- Locksmith, 44, broad and compact. Shaved head, brown canvas jacket over dark work clothes, work-worn hands.

## A Voice Below the Toll

Present day, the night of a tunnel’s closure. The booth still uses tape and analog controls. A toll booth and operations room above a fictional river crossing. Damp concrete and cable racks inside, a narrow rescue bank below.

Pale tungsten reaches the booth desk, and dim caged lamps make small amber patches on the tunnel wall. Cool shore light first touches the river at dawn. Clay orange, soot black, bottle green, silt gray and aged cream enamel. Hold neutral concrete and natural skin outside the lamp spill.

Use 32 mm square to the booth or tunnel, 50 mm at the desk and 75 mm through glass when distance matters. Fine grain in the room, slightly coarser on tape. Keep concrete and faces legible in the dark.

- Dispatcher, 46, lean. Straight black jaw-length bob with silver at one temple, rust-brown cardigan over a slate shirt, medium tan skin.
- Closure inspector and former boat repairer, 59, broad and tall. Gray braid, dark green waxed coat, rough hands.
- Closure worker, 32, compact. Shaved dark hair, blue work jacket with plain reflective piping, spare gloves.
- Stranded inspector, 27, slight. Thick short curls, faded bottle-green coveralls, gray knit underlayer.
- Dispatcher’s mentor on training tapes, 50, heavyset. Wavy graying hair, cream shirt and brown wool vest.

## Carbon Season

Six weeks in June and July 1977. A fictional valley, its township clerk’s room and old post window, a row of kitchens, and an unfinished replacement street.

Cloudlight at the clerk’s side window, overcast on the damp valley floor, hard sun picking out clean ochre dust on the new street. Faded milk paint, gray-green willow, ochre silt, navy carbon ink, unbleached paper.

32 mm at standing height along roads, 50 mm at hands and doors. Lift the camera above the valley only after water arrives. Soft edges, mild color-negative grain, dry highlights. Period materials do the dating.

- Township clerk, 42, compact. Dark brown hair pinned low, navy knitted vest, off-white blouse, pale skin, ink-stained index finger.
- Surveyor, 26, tall and wiry. Short fair hair, gray canvas jacket, clean brown lace-up boots.
- Moving-truck driver, 35, muscular. Short auburn hair, burnt-orange work shirt, brown corduroy trousers.
- Post room keeper, 66, slight. Silver curls, dove-gray cardigan and plum skirt.
- Relocation courier, 53, heavyset. Thinning dark hair, tan suit jacket and forest-green knit tie.

## Juniper and the Weather Wardrobe

An invented tram town in the last cold nights before spring. A small laundromat, a courtyard laundry line and rust earth foothills below a ring of seed sails.

Honey-yellow light from the laundromat windows lands on wet ground against indigo evening. Dilute apricot dawn stays low over the far hill. Paint neutral reflections into washer glass. An indigo sheet, honey window light, rust hills, oatmeal cotton, a little sage in the lost clothing.

Staged in planes like a 32 mm wide, then like a 50 mm detail for hands, folds and fasteners. Uneven cut-paper edges and charcoal tooth. Watercolor shadows and translucent tissue describe moving cloth.

- Girl who folds the wind, 10, short and slight. Short black jaw-length bob, mustard-ochre wool coat, slate-blue trousers, soft navy shoes.
- Laundromat keeper, 61, short and broad. Silver bun, blue apron over a moss-green cardigan.
- Boy waiting for the tram driver, 6, small with round shoulders. Dark curls, oatmeal coat, rust-red scarf.
- Seed-sail painter and father, 38, tall and rangy. Thick dark hair, muted teal work coat, canvas trousers flecked with chalk.
- Wind, a moving pocket of air. Seen only through a lift in blue cloth, a shifting tissue edge or a moving seam.

## Night Shift at the Spare Sky

A few lived-in generations into a fictional orbital settlement. Hush Dock, a working station with ribbed steel corridors, elbow-height school hooks, public lifts and an old ring seen in reinforced glass.

Clean working-white overheads. At night use navy at the window and a line of cobalt earthlight. One old domestic bulb warms its own doorway in the ring. Stalled red dusk is a story event. Warm gray steel, navy, cobalt earthlight, oxidized red hardware, one yellow bulb in the old ring.

35 mm on the corridor and square, 50 mm at the window. Preserve separate image planes for actual space and reflected rooms. Fine natural night grain on working steel, lightly coarser grain in the reflected layer.

- Sky technician, 34, compact and athletic. Cropped black hair, off-white work coverall and graphite underlayer.
- Weather station worker, 55, heavyset. Close steel-gray beard, navy insulated jacket and gray knit collar.
- Corridor inspector, 32, tall and lean. Thick brown curls, faded green coverall and inherited brown work boots.
- Station resident, 24, slight. Shoulder-length auburn hair, burgundy quilted vest over a dark shirt.
- Girl from the old ring, 11, small and wiry. Cropped dark curls, oatmeal jacket and worn red lace-up shoes.

## The Second First Course

Present day, late-summer wedding service into the last staff meal. A small hotel due to close, two kitchens sharing one pass, a reception room and a delivery porch just wide enough for a folding chair.

Hard white working lights over steel, soft bounce from the cream dining walls, and one tungsten bulb that warms the porch step against dusk blue. Glazed cream china, aged white paint, bruised plum, brushed steel, warm toast and straw.

35 mm down the long pass, 50 mm at hands and dishes, 65 mm low under the porch light. Fine grain and clean midtones. Keep china just below clip and faces natural.

- Visiting wedding chef, 36, compact and strong. Black hair tied at the nape, high-collared white chef jacket, dark plum apron and deep brown skin.
- House chef, 38, broad and rangy. Close dark curls, pale blue work shirt with rolled sleeves and white apron.
- Retiring banquet cook, 62, short and broad. Gray hair in a loose coil, oatmeal chef jacket and brick apron.
- Bride and former server, 31, tall and slender. Short dark bob, simple ivory ceremony dress, wheat-colored coat.
- Banquet server, 25, slim. Close-cropped brown hair, white shirt, narrow black apron.

## The Tide Has a Timetable

Present day, the last winter timetable of a small walk-on ferry. A fictional tidal inlet with two public landings. The ferry is plain aluminum with a cream cabin and a bench sloped toward a drain.

Pale overcast at first light, oyster haze and a flat silver sky at midday. Cabin light stays natural. Cold gray water, oyster white, near-navy outerwear, faded burnt-orange mooring rope.

50 mm from the public bank, 35 mm at bench height and from beside travelers, 65 mm for gloves, bags and feet. Fine overcast texture with gentle low contrast. Keep wet wool, rope and salt marks distinct.

- Deckhand, 48, sturdy. Graying dark hair tucked under a rust knit cap, navy waterproof shell and black gloves.
- Apprentice pastry cook, 21, slight. Short curls, gray duffel coat, plum scarf and a small insulated bag.
- Grocery runner, 57, stocky. Salt-and-pepper hair, dark olive raincoat, woven shopping bags.
- Ferry timetable scheduler, 46, tall and lean. Close black bob, charcoal wool coat, cream gloves.

## The Window for Exceptions

Present day, mainly during municipal office hours. One public counter with a brass rail, oatmeal laminate and old frosted glass, a records room, and a nearby curb under a plum tree.

Flat cool overheads and broad winter daylight from high side windows. At lunch some fluorescent tubes switch off. Oatmeal laminate, cream paper, verdigris brass, toner gray and muted plum.

35 mm square to the counter, a fixed eye height and 50 mm through its opening, 65 mm at a sheet of paper from waist height. Very fine grain, muted contrast and natural skin. Hold the pause after someone’s expected answer.

- Permits clerk, 39, compact. Plain auburn bob parted slightly to the left, fine wire-frame glasses, muted slate-blue cardigan over an ivory striped cotton shirt, pale skin.
- Former records clerk, 63, tall and narrow. Soft gray hair, gray-green sweater vest over a cream shirt.
- Lost-property clerk, 24, lanky. Close black curls, navy overshirt and gray trousers.
- Acting manager, 48, sturdy. Short salt-and-pepper hair, oatmeal blazer and moss-green shirt.
