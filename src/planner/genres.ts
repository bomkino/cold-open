export interface GenrePage {
  beat: string;
  after?: string;
  reason: string;
}

interface Preference {
  ids: string[];
  reason: string;
}

export interface GenreProfile {
  id: string;
  name: string;
  add: GenrePage[];
  remove: GenrePage[];
  pacing: GenrePage[];
  families: Preference;
  masters: Preference;
  palette: Preference;
  pair: Preference;
}

export const genres: readonly GenreProfile[] = [
  {
    id: 'drama', name: 'Drama',
    add: [{ beat: 'relationships', after: 'character', reason: 'Put the obligation between people on the page after meeting them.' }],
    remove: [{ beat: 'comps', reason: 'Keep the default structure on the people while preserving any references supplied.' }],
    pacing: [{ beat: 'creator-note', after: 'logline', reason: 'Let the filmmaker speak before the story gets dense.' }],
    families: { ids: ['people', 'story'], reason: 'Give choices and consequences the most space.' },
    masters: { ids: ['cover-room-and-threshold', 'character-in-relation'], reason: 'A single place or an unhurried portrait gives the reader somewhere to look.' },
    palette: { ids: ['window-light', 'pool-light'], reason: 'A modest range of colors leaves room for the characters.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'An editorial display face leaves prose to a readable sans.' },
  },
  {
    id: 'comedy', name: 'Comedy',
    add: [{ beat: 'tone', after: 'cover', reason: 'Show the comic voice on page two so the premise arrives in the right register.' }],
    remove: [{ beat: 'themes', reason: 'Keep the default sequence moving to the action and the voice.' }],
    pacing: [{ beat: 'logline', after: 'tone', reason: 'Use the short premise as a breath after the first example of the voice.' }],
    families: { ids: ['openers', 'people'], reason: 'Short lines and reactions show the timing.' },
    masters: { ids: ['logline-quiet', 'cover-title-spoken-aloud'], reason: 'A text-led card can land a turn without visual competition.' },
    palette: { ids: ['office-day', 'pool-light'], reason: 'A clear light palette lets a deadpan line land.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'A compact title leaves room for two short lines with a change in timing.' },
  },
  {
    id: 'romance', name: 'Romance',
    add: [{ beat: 'relationships', after: 'character', reason: 'Show what can pass between the two leads before turning to production detail.' }],
    remove: [{ beat: 'casting', reason: 'Start with the connection on the page and bring any supplied attachments along.' }],
    pacing: [{ beat: 'tone', after: 'relationships', reason: 'Leave room for the emotional turn after the relationship is clear.' }],
    families: { ids: ['people', 'world-look'], reason: 'Faces and shared places hold the story’s changes in distance.' },
    masters: { ids: ['relationships-two-wants', 'cover-two-people-speaking'], reason: 'A paired frame or a place shared by two people brings the relationship forward.' },
    palette: { ids: ['late-dinner', 'pool-light'], reason: 'Warm paper carries tenderness without asking for a bright accent.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'A soft serif title can sit against plain, direct reading copy.' },
  },
  {
    id: 'horror', name: 'Horror',
    add: [
      { beat: 'tone', after: 'logline', reason: 'Let the reader feel the threat before the deck describes it.' },
      { beat: 'sound', after: 'tone', reason: 'Give the threat an audible presence before revealing it in a picture.' },
    ],
    remove: [{ beat: 'casting', reason: 'Keep the opening on what can be felt rather than who appears.' }],
    pacing: [
      { beat: 'tone', after: 'logline', reason: 'Move from the premise into atmosphere without explaining the reveal.' },
      { beat: 'visual', after: 'story', reason: 'Place the picture references after the account of how the threat is discovered.' },
    ],
    families: { ids: ['sound', 'openers'], reason: 'Voice and absence can evoke the threat without depicting it.' },
    masters: { ids: ['cover-title-spoken-aloud', 'sound-after-picture'], reason: 'A title with negative space or one audible detail holds back the reveal.' },
    palette: { ids: ['blackwater', 'monitor-room'], reason: 'Dark fields leave a controlled focal point for sparse material.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'Narrow display texture and steady prose keep the tension legible.' },
  },
  {
    id: 'thriller', name: 'Thriller',
    add: [{ beat: 'story', after: 'synopsis', reason: 'Show how the pressure increases once the situation is understood.' }],
    remove: [{ beat: 'themes', reason: 'Keep the default sequence on decisions under pressure.' }],
    pacing: [{ beat: 'sound', after: 'story', reason: 'Use a short audible cue to reset attention after the escalation.' }],
    families: { ids: ['story', 'sound'], reason: 'Sequence and signals can make the pressure readable.' },
    masters: { ids: ['cover-a-deadline', 'story-before-dawn'], reason: 'A place under tension and a clear progression sharpen the premise.' },
    palette: { ids: ['monitor-room', 'pool-light'], reason: 'Cool low light makes each small signal count.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'Compact headings read quickly against steady body copy.' },
  },
  {
    id: 'mystery', name: 'Mystery',
    add: [{ beat: 'world', after: 'logline', reason: 'Establish which places and rules make the puzzle possible.' }],
    remove: [{ beat: 'casting', reason: 'Give the space to the trail of evidence first.' }],
    pacing: [{ beat: 'tone', after: 'world', reason: 'Use a quiet page between placing the clues and describing their sequence.' }],
    families: { ids: ['story', 'world-look'], reason: 'Readers need clear relationships between places, clues, and time.' },
    masters: { ids: ['story-before-dawn', 'cover-what-was-left-behind'], reason: 'Track sequence and place separately so the reader knows what to follow.' },
    palette: { ids: ['fog-glass', 'monitor-room'], reason: 'Small changes in value can signal the next clue.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'An editorial voice supports a reader following details at their own pace.' },
  },
  {
    id: 'action', name: 'Action',
    add: [{ beat: 'visual', after: 'story', reason: 'Give the reader a concrete sense of the geography and scale of the set piece.' }],
    remove: [{ beat: 'themes', reason: 'Keep the default pitch on what the audience sees people do.' }],
    pacing: [{ beat: 'character', after: 'visual', reason: 'Pause for the person and stakes after the physical sequence.' }],
    families: { ids: ['story', 'world-look'], reason: 'Space, sequence, and physical consequences need to read together.' },
    masters: { ids: ['story-before-dawn', 'cover-action-already-under-way'], reason: 'A wide frame and an ordered sequence establish physical stakes.' },
    palette: { ids: ['roadflare', 'monitor-room'], reason: 'A single bright signal can direct the eye through a busy frame.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'A direct condensed heading holds across wider images.' },
  },
  {
    id: 'adventure', name: 'Adventure',
    add: [{ beat: 'world', after: 'logline', reason: 'Make the route and its obstacles part of the hook.' }],
    remove: [{ beat: 'comps', reason: 'Keep the default opening on the places the reader can imagine entering.' }],
    pacing: [{ beat: 'visual', after: 'world', reason: 'Let one place settle before the trip starts to move.' }],
    families: { ids: ['world-look', 'story'], reason: 'Give the journey both a visible place and a sequence.' },
    masters: { ids: ['cover-hand-drawn-route', 'place-before-people'], reason: 'A single destination and a readable route make movement concrete.' },
    palette: { ids: ['topographic-day', 'pool-light'], reason: 'Open values suit a pitch that moves between places.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'Strong labels can support place and time without crowding the pictures.' },
  },
  {
    id: 'crime', name: 'Crime',
    add: [{ beat: 'relationships', after: 'character', reason: 'Map obligations and loyalties that shape the decisions.' }],
    remove: [{ beat: 'casting', reason: 'Give precedence to the hierarchy inside the story.' }],
    pacing: [{ beat: 'world', after: 'relationships', reason: 'Give the reader one context page after the more intricate network.' }],
    families: { ids: ['people', 'story'], reason: 'A clear relationship map and sequence keep the implications readable.' },
    masters: { ids: ['relationships-two-wants', 'story-before-dawn'], reason: 'Put the network and actions on separate pages when both are supplied.' },
    palette: { ids: ['sodium-street', 'monitor-room'], reason: 'A darker field with a restrained accent can distinguish links in a network.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'Clear labels leave room for relationships and short supporting details.' },
  },
  {
    id: 'sci-fi', name: 'Science fiction',
    add: [{ beat: 'world', after: 'logline', reason: 'Give the reader the one changed rule that makes the story possible.' }],
    remove: [{ beat: 'casting', reason: 'Spend the default space on the world’s rule and the people living with it.' }],
    pacing: [{ beat: 'character', after: 'world', reason: 'Follow the world rule with one person’s ordinary life.' }],
    families: { ids: ['world-look', 'story'], reason: 'Support a readable distinction between the setting and what changes in it.' },
    masters: { ids: ['cover-rule-and-exception', 'place-before-people'], reason: 'Place and a precise rule show what makes this future distinct.' },
    palette: { ids: ['glass-orbit', 'monitor-room'], reason: 'Cool accents can mark a new technology without turning every page into a display.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'A technical heading can sit beside ordinary, legible prose.' },
  },
  {
    id: 'fantasy', name: 'Fantasy',
    add: [{ beat: 'world', after: 'logline', reason: 'Explain one governing rule before asking the reader to remember names.' }],
    remove: [{ beat: 'comps', reason: 'Let the invented world introduce itself in the default structure.' }],
    pacing: [{ beat: 'quote', after: 'world', reason: 'Use a supplied line of story voice to bring the rule back to a human scale.' }],
    families: { ids: ['world-look', 'people'], reason: 'Concrete places and people can ground the unfamiliar.' },
    masters: { ids: ['place-before-people', 'cover-rule-and-exception'], reason: 'A single clear rule and a place give the reader two ways in.' },
    palette: { ids: ['ink-and-moss', 'pool-light'], reason: 'An earth register allows the unusual visual detail to carry emphasis.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'A distinct title letterform leaves names readable in the body.' },
  },
  {
    id: 'period', name: 'Period',
    add: [{ beat: 'world', after: 'synopsis', reason: 'Make the rules and work of the time specific once the reader knows the story.' }],
    remove: [{ beat: 'casting', reason: 'Give the default space to the conditions that shape the decisions.' }],
    pacing: [{ beat: 'visual', after: 'world', reason: 'Let one object or frame carry the weight of a place in time.' }],
    families: { ids: ['world-look', 'story'], reason: 'Materials and sequence make period detail do story work.' },
    masters: { ids: ['cover-piece-of-the-record', 'place-before-people'], reason: 'A place or physical object makes the past tangible.' },
    palette: { ids: ['carbon-paper', 'pool-light'], reason: 'Paper-like tones can hold records, photographs, and long prose together.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'Editorial proportions suit a deck moving between records and scenes.' },
  },
  {
    id: 'documentary', name: 'Documentary',
    add: [
      { beat: 'access', after: 'logline', reason: 'Establish what can be filmed before asking the reader to trust the proposed story.' },
      { beat: 'ethics', after: 'access', reason: 'Explain how the people on screen can take part on their terms.' },
    ],
    remove: [{ beat: 'casting', reason: 'Lead with the actual participants and access.' }],
    pacing: [{ beat: 'quote', after: 'ethics', reason: 'A supplied participant quote can bring a human voice into the practical sequence.' }],
    families: { ids: ['documentary', 'people'], reason: 'Choose compositions that keep permissions and participants clear.' },
    masters: { ids: ['access-and-limit', 'quote-with-attribution'], reason: 'Give a separate job to permission details and participant voice.' },
    palette: { ids: ['field-notes', 'pool-light'], reason: 'A quiet palette lets real-world images keep their detail.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'Familiar reading proportions keep access and care commitments readable.' },
  },
  {
    id: 'coming-of-age', name: 'Coming of age',
    add: [{ beat: 'character', after: 'logline', reason: 'Introduce what the central person wants before explaining what they learn.' }],
    remove: [{ beat: 'casting', reason: 'Show the person’s own point of view first.' }],
    pacing: [{ beat: 'creator-note', after: 'character', reason: 'Leave a quiet place for the filmmaker’s reason to hold that perspective.' }],
    families: { ids: ['people', 'openers'], reason: 'A strong voice and one clear character choice set the film’s scale.' },
    masters: { ids: ['character-in-relation', 'logline-quiet'], reason: 'Give one character and one short action their own space.' },
    palette: { ids: ['sweater-weather', 'pool-light'], reason: 'An everyday warm accent keeps the pitch close to the character’s world.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'A modest display face fits an intimate point of view.' },
  },
  {
    id: 'family', name: 'Family',
    add: [{ beat: 'visual', after: 'logline', reason: 'Offer a clear image that different ages can enter together.' }],
    remove: [{ beat: 'budget', reason: 'Keep unsupplied planning detail in the spares.' }],
    pacing: [{ beat: 'sound', after: 'visual', reason: 'Leave a short pause for the sound that gives the world a playful rule.' }],
    families: { ids: ['world-look', 'animation'], reason: 'A readable frame and purposeful movement can explain more than a long description.' },
    masters: { ids: ['style-frame-action', 'cover-first-thing-the-audience-knows'], reason: 'A representative frame gives a fast sense of scale and warmth.' },
    palette: { ids: ['paper-kite', 'pool-light'], reason: 'Open values leave space for brighter picture color.' },
    pair: { ids: ['barlow-work', 'instrument-dm'], reason: 'Clear shapes suit a short, easy-to-read premise.' },
  },
  {
    id: 'experimental', name: 'Experimental',
    add: [{ beat: 'creator-note', after: 'logline', reason: 'Explain the viewing experience and the decision behind the form early.' }],
    remove: [{ beat: 'comps', reason: 'Give the formal proposition its own reading before comparison.' }],
    pacing: [{ beat: 'quote', after: 'creator-note', reason: 'A supplied line can give the reader a moment of the work itself.' }],
    families: { ids: ['wildcards', 'sound'], reason: 'Look for a page whose form makes the film’s idea felt.' },
    masters: { ids: ['cover-title-spoken-aloud', 'sound-after-picture'], reason: 'One typographic or audible gesture can demonstrate the approach.' },
    palette: { ids: ['projection-test', 'monitor-room'], reason: 'A restricted palette leaves the page structure visible.' },
    pair: { ids: ['instrument-dm', 'barlow-work'], reason: 'Contrasting voices make an intentional alternation easy to read.' },
  },
  {
    id: 'animation', name: 'Animation',
    add: [{ beat: 'style-frame', after: 'logline', reason: 'Show a pose or frame that demonstrates what the medium does to the story.' }],
    remove: [{ beat: 'casting', reason: 'Keep unsupplied voice casting details out of the navigation.' }],
    pacing: [{ beat: 'animation-method', after: 'style-frame', reason: 'Pair the visible result with the filmmaker’s physical production method.' }],
    families: { ids: ['animation', 'world-look'], reason: 'Preserve original poses and let the differences between frames show motion.' },
    masters: { ids: ['style-frame-action', 'animation-method-material'], reason: 'A single frame and one process detail can demonstrate a form.' },
    palette: { ids: ['cut-paper', 'painted-cels'], reason: 'Paper or painted color gives an original drawing a readable surface.' },
    pair: { ids: ['spartan-spectral', 'barlow-work'], reason: 'Strong silhouette and a clear reading face serve short process notes.' },
  },
  {
    id: 'festival-arthouse', name: 'Festival and arthouse',
    add: [{ beat: 'creator-note', after: 'logline', reason: 'Place the maker’s position beside the premise, so readers can understand how the film sees it.' }],
    remove: [{ beat: 'comps', reason: 'Keep unsupplied comparisons out of the opening reading sequence.' }],
    pacing: [{ beat: 'sound', after: 'visual', reason: 'Give one formal choice time to register before the practical details.' }],
    families: { ids: ['openers', 'wildcards', 'festival-grant'], reason: 'Give the distinctive experience and application answers their own room.' },
    masters: { ids: ['creator-open-letter', 'sound-after-picture'], reason: 'A plain first-person statement and a listening page support a specific point of view.' },
    palette: { ids: ['far-row', 'print-dust'], reason: 'A controlled range of colors leaves space for the original grade.' },
    pair: { ids: ['newsreader-spectral', 'instrument-dm'], reason: 'Serif titles and durable prose read with the steadiness of an exhibition note.' },
  },
  {
    id: 'essay-film', name: 'Essay Film',
    add: [
      { beat: 'creator-note', after: 'logline', reason: 'Give the filmmaker’s stake and position after the question and before the reader meets the evidence.' },
      { beat: 'synopsis', after: 'creator-note', reason: 'Describe how the inquiry develops and identify what the film still has to find out.' },
    ],
    remove: [{ beat: 'comps', reason: 'Leave room for the inquiry to establish its own terms. Keep any comparisons the filmmaker supplied.' }],
    pacing: [
      { beat: 'previous-work', after: 'synopsis', reason: 'Keep a supplied earlier work with the section it helps explain and retain its version and entry point.' },
      { beat: 'visual', after: 'synopsis', reason: 'Let a supplied image carry the last thought that grew out of the inquiry.' },
      { beat: 'sound', after: 'synopsis', reason: 'Give a supplied sound or silence its place after the argument has moved.' },
      { beat: 'story', after: 'synopsis', reason: 'Follow the changes in the argument after introducing the film’s construction.' },
      { beat: 'archive', after: 'creator-note', reason: 'Place any attributed records after the filmmaker’s position and before the inference. Leave their limits visible.' },
    ],
    families: { ids: ['documentary', 'openers', 'story', 'festival-grant'], reason: 'Give the filmmaker’s voice, attributed evidence, and the developing inquiry their own reading positions.' },
    masters: { ids: ['creator-open-letter', 'archive-where-the-records-disagree', 'synopsis-continuous', 'work-sample-where-to-start'], reason: 'Use sustained prose for the filmmaker and keep a source’s limits visible beside its account.' },
    palette: { ids: ['margin-ink', 'carbon-paper', 'print-dust'], reason: 'Color in the ink gives the filmmaker’s voice a presence on a quiet paper surface.' },
    pair: { ids: ['source-source', 'newsreader-spectral', 'source-public'], reason: 'A steady editorial face carries the filmmaker’s voice through a long passage.' },
  },
  {
    id: 'dance-film', name: 'Dance Film',
    add: [
      { beat: 'visual', after: 'logline', reason: 'State the rule for the camera in relation to a visible movement before showing the sequence.' },
      { beat: 'story', after: 'visual', reason: 'Follow one transfer of weight, gesture, or change of distance through the space.' },
    ],
    remove: [{ beat: 'comps', reason: 'Give the physical action the first demonstration. Keep any supplied references.' }],
    pacing: [
      { beat: 'creator-note', after: 'story', reason: 'Give the filmmaker room to explain the movement once the reader can picture it.' },
      { beat: 'character', after: 'story', reason: 'Introduce the performer’s role after the action makes their relationship clear.' },
      { beat: 'proof', after: 'story', reason: 'Put a supplied rehearsal or camera test after the movement and identify what the crew can observe.' },
      { beat: 'sound', after: 'story', reason: 'Follow the movement with any supplied room sound, breath, score, or silence.' },
    ],
    families: { ids: ['world-look', 'openers', 'story', 'proof'], reason: 'Keep the performer, camera, and space readable in the order the movement happens.' },
    masters: { ids: ['look-lens-blocking', 'look-reference-in-words', 'opening-scene-in-progress', 'story-before-dawn', 'a-testable-scene'], reason: 'Explain how a gesture changes through the frame, using a written movement note when no stills are available.' },
    palette: { ids: ['far-row', 'orchid-stock', 'window-light'], reason: 'A controlled stage color leaves space for the body and the floor to define the image.' },
    pair: { ids: ['barlow-work', 'fraunces-work', 'newsreader-public'], reason: 'Open reading type keeps the camera rule and movement sequence readable at a glance.' },
  },
];

export const genreRuleCount = genres.reduce((total, genre) => total + genre.add.length + genre.remove.length + genre.pacing.length + 4, 0);
