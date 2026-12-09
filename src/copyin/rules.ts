interface SectionRule {
  beat: string;
  page?: string;
  names: string[];
  reason: string;
  multiline?: boolean;
}

export const sectionRules: readonly SectionRule[] = [
  { beat: 'cover', names: ['title', 'project title', 'working title', 'film title', 'series title'], reason: 'The label identifies the project title.' },
  { beat: 'scene-line', page: 'cover', names: ['cold open line', 'cover scene line'], reason: 'The heading gives the line that comes before the title.' },
  { beat: 'scheduled-time', page: 'cover', names: ['cover time', 'timetable cue'], reason: 'The heading states the supplied time relevant to the cover.' },
  { beat: 'sound-cue', page: 'cover', names: ['cover sound', 'cover sound cue'], reason: 'The heading gives the audible event that opens the film.' },
  { beat: 'archive-source', page: 'cover', names: ['cover record', 'cover record credit'], reason: 'The heading credits the record shown on the cover.' },
  { beat: 'opening-fact', page: 'cover', names: ['cover fact', 'cover premise'], reason: 'The heading states the fact the cover introduces.' },
  { beat: 'fact-source', page: 'cover', names: ['cover fact source', 'cover source'], reason: 'The heading identifies the supplied source for the cover fact.' },
  { beat: 'logline', names: ['logline', 'log line', 'one line', 'one line pitch', 'one liner', 'one sentence', 'the hook', 'elevator pitch', 'premise'], reason: 'The label announces the pitch in a line.' },
  { beat: 'creator-note', names: ["creator's note", "creator's statement", "director's note", "director's statement", "writer's note", "writer's statement", 'note from the director', 'from the director', "creator note", "director note", 'note from the creator', 'artist statement', 'personal statement', 'why me', 'why i want to make this'], reason: 'The writer is introducing their point of view.', multiline: true },
  { beat: 'directing-principle', page: 'creator-note', names: ['directing principle', 'the directing choice'], reason: 'The heading gives the choice the director explains.' },
  { beat: 'working-material-source', page: 'creator-note', names: ['maker image source', 'artist image source'], reason: 'The heading identifies the picture used in the maker’s note.' },
  { beat: 'synopsis', names: ['synopsis', 'short synopsis', 'long synopsis', 'summary', 'short summary', "what it's about", "what this is about", 'one paragraph summary', 'overview', 'about the film'], reason: 'The heading announces an account of the whole project.', multiline: true },
  { beat: 'synopsis-coda', page: 'synopsis', names: ['final action', 'closing action', 'last action'], reason: 'The heading singles out the last action in the synopsis.' },
  { beat: 'facts', names: ['facts', 'format', 'project facts', 'at a glance', 'the details', 'specs', 'runtime', 'duration', 'running time', 'length', 'genre', 'stage', 'status', 'format and length'], reason: 'Format and production details belong with the project facts.' },
  { beat: 'story', names: ['story', 'the story', 'treatment', 'outline', 'plot', 'beat sheet', 'story beats', 'story outline', 'the turn', 'ending', 'the ending', 'finale', 'opening', 'the beginning', 'narrative arc'], reason: 'The label identifies the events or progression of the story.', multiline: true },
  { beat: 'story-observation', page: 'story', names: ['story observation', 'story heading'], reason: 'The heading gives the maker’s reading of a particular beat.' },
  { beat: 'character', names: ['character', 'characters', 'main characters', 'the characters', 'key characters', 'protagonist', 'antagonist', 'participants', 'contributors', 'subjects', 'people'], reason: 'The heading names the people the film follows.', multiline: true },
  { beat: 'character-name', page: 'character', names: ['character name', 'name of character'], reason: 'The heading gives the name separately from the profile.' },
  { beat: 'relationships', names: ['relationships', 'character relationships', 'the relationships', 'the ensemble', 'ensemble', 'character dynamics', 'dynamics'], reason: 'The heading describes how the people in the story relate to one another.', multiline: true },
  { beat: 'casting', names: ['cast', 'casting', 'dream cast', 'attached cast', 'casting ideas', 'cast wishlist', 'casting references', 'cast attachments'], reason: 'The heading concerns performers or casting references.' },
  { beat: 'casting-open-status', page: 'casting', names: ['open roles', 'roles still open'], reason: 'The heading separates roles still open from any attachment.' },
  { beat: 'series-engine', names: ['series engine', 'episode engine', 'engine', 'the engine', 'what happens every week', 'every week', 'how it repeats', 'series format', 'episode format', 'the repeatable engine'], reason: 'The heading identifies what generates another episode.', multiline: true },
  { beat: 'engine-example-one', page: 'series-engine', names: ['first case', 'first engine example'], reason: 'The heading gives one example of the recurring story.' },
  { beat: 'engine-example-two', page: 'series-engine', names: ['second case', 'second engine example'], reason: 'The heading gives another example of the recurring story.' },
  { beat: 'episode', names: ['episodes', 'episode breakdown', 'episode outline', 'episode guide', 'episode list', 'season arc', 'season outline', 'the season', 'season breakdown', 'episode summaries'], reason: 'The heading identifies an episode or the shape of a season.', multiline: true },
  { beat: 'episode-turn', page: 'episode', names: ['episode turn', 'episode discovery', 'episode reversal'], reason: 'The heading gives the change that turns the episode.' },
  { beat: 'pilot', names: ['pilot', 'the pilot', 'pilot story', 'pilot episode'], reason: 'The heading describes the first episode as its own story.', multiline: true },
  { beat: 'future-seasons', names: ['future seasons', 'future series', 'season two and beyond', 'season 2 and beyond', 'beyond season one', 'beyond season 1', 'where it goes', 'next seasons', 'returning seasons'], reason: 'The heading looks beyond the first season.', multiline: true },
  { beat: 'next-season', page: 'future-seasons', names: ['next season', 'season two direction', 'season 2 direction'], reason: 'The heading proposes what changes in the next season.' },
  { beat: 'later-season', page: 'future-seasons', names: ['later seasons', 'further seasons', 'season three and beyond', 'season 3 and beyond'], reason: 'The heading proposes a further expansion of the story.' },
  { beat: 'world', names: ['world', 'the world', 'setting', 'the setting', 'time and place', 'locations', 'location', 'where it happens', 'where are we'], reason: 'The heading gives the reader the places and conditions of the story.', multiline: true },
  { beat: 'tone', names: ['tone', 'the tone', 'mood', 'feel', 'how it feels', 'what it feels like', 'texture', 'the feeling'], reason: 'The heading names the feeling and register of the film.', multiline: true },
  { beat: 'visual', names: ['visuals', 'visual', 'visual references', 'visual approach', 'visual language', 'look', 'look and feel', 'the look', 'camera', 'cinematography', 'color', 'colour', 'lighting', 'production design', 'costume', 'moodboard', 'mood board', 'what it looks like'], reason: 'The heading describes what appears in the frame.', multiline: true },
  { beat: 'visual-departure-heading', page: 'visual', names: ['camera change heading', 'visual departure heading'], reason: 'The heading names the filmmaker’s own camera choice in a few words.' },
  { beat: 'visual-departure', page: 'visual', names: ['camera change', 'visual departure'], reason: 'The heading separates a reference from what this film will do differently.' },
  { beat: 'sound', names: ['sound', 'sound design', 'sound world', 'music', 'score', 'silence', 'what it sounds like', 'how it sounds'], reason: 'The heading describes what the audience hears.', multiline: true },
  { beat: 'themes', names: ['themes', 'theme', 'the themes', 'what lies underneath', 'subtext', 'what it means'], reason: 'The heading points to the ideas running through the story.', multiline: true },
  { beat: 'why-now', names: ['why now', 'why this now', 'why this film now', 'timeliness', 'urgency', 'why it matters now', 'why tell it now'], reason: 'The heading explains why this is the time to make or watch the project.', multiline: true },
  { beat: 'comps', names: ['comps', 'comparisons', 'comparables', 'comparable titles', 'comparison titles', 'reference titles', 'similar films', 'in the company of'], reason: 'The heading places the film in relation to other work.', multiline: true },
  { beat: 'first-reference', page: 'comps', names: ['first comparison', 'first comp'], reason: 'The heading names the first work in a comparison.' },
  { beat: 'second-reference', page: 'comps', names: ['second comparison', 'second comp'], reason: 'The heading names the second work in a comparison.' },
  { beat: 'ask', names: ['ask', 'the ask', 'what we need', 'looking for', "what we're looking for", 'next step', 'what would help', 'what are we asking for', 'support needed'], reason: 'The heading asks the reader for a next step.', multiline: true },
  { beat: 'team', names: ['team', 'the team', 'crew', 'key crew', 'bios', 'biographies', 'filmmaker', 'filmmakers', 'director bio', 'creator bio', 'author', 'authors', 'credit', 'credits', 'written by', 'written and directed by'], reason: 'The heading identifies the people making the project.', multiline: true },
  { beat: 'prior-work-source', page: 'team', names: ['bio image source', 'biography still credit'], reason: 'The heading identifies the still shown with a filmmaker’s biography.' },
  { beat: 'contact', names: ['contact', 'contact info', 'contact information', 'details to reach us', 'get in touch'], reason: 'The label says how to reach the filmmakers.' },
  { beat: 'budget', names: ['budget', 'budget range', 'budget band', 'costs', 'estimated costs', 'production budget'], reason: 'The heading identifies production costs.' },
  { beat: 'working-band', page: 'budget', names: ['working budget band', 'working band'], reason: 'The heading states the actual working range or band.' },
  { beat: 'schedule', names: ['schedule', 'production schedule', 'timeline', 'shoot dates', 'production timeline', 'draft date', 'key dates'], reason: 'The heading identifies production dates.' },
  { beat: 'financing', names: ['financing', 'finance', 'financing plan', 'funding', 'funding plan', 'raised to date'], reason: 'The heading describes the sources or progress of funding.', multiline: true },
  { beat: 'state-headline', page: 'financing', names: ['financing status', 'funding status'], reason: 'The heading names the financial status supplied by the writer.' },
  { beat: 'audience', names: ['audience', 'target audience', 'who it is for', "who it's for", 'distribution', 'distribution plan', 'release plan'], reason: 'The heading identifies the audience or how the project will reach it.', multiline: true },
  { beat: 'access', names: ['access', 'access plan', 'subject access', 'location access', 'filming access', 'permissions'], reason: 'The heading describes what the filmmakers can actually observe or film.', multiline: true },
  { beat: 'access-limits', page: 'access', names: ['access limits', 'filming limits', 'pending permission', 'pending permissions'], reason: 'The heading gives what remains limited or unconfirmed.' },
  { beat: 'access-image-source', page: 'access', names: ['access image source', 'route image source'], reason: 'The heading identifies the image that illustrates the pending access route.' },
  { beat: 'ethics', names: ['ethics', 'consent', 'ethics and consent', 'consent plan', 'duty of care', 'participant care', 'safeguarding'], reason: 'The heading describes how people in the film will be treated.', multiline: true },
  { beat: 'consent-action', page: 'ethics', names: ['consent action', 'consent in practice'], reason: 'The heading gives the concrete consent decision in the filmmaker’s own words.' },
  { beat: 'archive', names: ['archive', 'archives', 'archive materials', 'archival material', 'archive sources', 'clearance', 'rights'], reason: 'The heading identifies existing records or their permission status.', multiline: true },
  { beat: 'record-a-source', page: 'archive', names: ['first record source', 'archive a source'], reason: 'The heading identifies the source of the first item.' },
  { beat: 'record-a-date', page: 'archive', names: ['first record date', 'archive a date'], reason: 'The heading states the supplied date for the first item.' },
  { beat: 'record-b-source', page: 'archive', names: ['second record source', 'archive b source'], reason: 'The heading identifies the source of the second item.' },
  { beat: 'record-b-date', page: 'archive', names: ['second record date', 'archive b date'], reason: 'The heading states the supplied date for the second item.' },
  { beat: 'impact', names: ['impact', 'impact strategy', 'impact plan', 'public impact'], reason: 'The heading describes the change the film hopes to support.', multiline: true },
  { beat: 'outreach', names: ['outreach', 'community outreach', 'outreach plan', 'partnerships', 'community engagement'], reason: 'The heading describes relationships beyond the production.', multiline: true },
  { beat: 'festival', names: ['festival', 'festivals', 'festival strategy', 'festival plan', 'festival submission', 'submission notes', 'premiere status'], reason: 'The heading speaks to programming, submissions, or premiere status.', multiline: true },
  { beat: 'official-field', page: 'festival', names: ['application field', 'festival question'], reason: 'The heading gives the wording requested by the festival.' },
  { beat: 'grant', names: ['grant', 'grant request', 'grant application', 'use of funds', 'work sample', 'support material', 'submission materials'], reason: 'The heading answers an application or funding prompt.', multiline: true },
  { beat: 'funded-action', page: 'grant', names: ['funded action', 'what funding would pay for'], reason: 'The heading states the particular work the grant would support.' },
  { beat: 'previous-work', names: ['previous work', 'prior work', 'filmography', 'past work', 'selected work'], reason: 'The heading points to past work the filmmakers can show.' },
  { beat: 'prior-title', page: 'previous-work', names: ['previous work title', 'earlier project title'], reason: 'The heading names the earlier work being shown.' },
  { beat: 'work-source', page: 'previous-work', names: ['previous work credit', 'work source and credit'], reason: 'The heading gives the source or credit for the earlier work.' },
  { beat: 'style-frame', names: ['style frame', 'style frames', 'frame studies', 'style study', 'concept art'], reason: 'The heading describes a representative frame from the intended visual system.', multiline: true },
  { beat: 'frame-observation', page: 'style-frame', names: ['frame observation', 'frame title'], reason: 'The heading names the movement or visual observation shown in the frame.' },
  { beat: 'turnaround', names: ['turnaround', 'turnarounds', 'character turnarounds', 'model sheet', 'model sheets', 'character design'], reason: 'The heading shows how an animated character holds together from different angles.', multiline: true },
  { beat: 'animation-method', names: ['animation method', 'animation technique', 'animation pipeline', 'movement tests', 'motion tests', 'how it moves', 'animation process'], reason: 'The heading sets out a practical method for making the animation.', multiline: true },
  { beat: 'proof', names: ['proof of concept', 'poc', 'proof', 'what this proves', 'test scene', 'proof scene', 'proof of concept scene'], reason: 'The heading spells out what a filmed test can demonstrate.', multiline: true },
  { beat: 'test-scene-name', page: 'proof', names: ['test scene name', 'proof scene title'], reason: 'The heading gives the name of the scene the filmmaker will test.' },
  { beat: 'proof-frame-source', page: 'proof', names: ['proof image source', 'test still credit'], reason: 'The heading identifies the pictured test or location reference.' },
  { beat: 'feature-path', names: ['feature path', 'path to feature', 'the larger project', 'feature version', 'path to series', 'next version'], reason: 'The heading connects the test film to a larger project.', multiline: true },
  { beat: 'quote', names: ['quote', 'pull quote', 'epigraph', 'subject voice', "subject's voice", 'testimony'], reason: 'The label identifies words to give their own space.' },
  { beat: 'press', names: ['press', 'awards', 'press and awards', 'press coverage', 'recognition'], reason: 'The label identifies coverage or awards.' },
  { beat: 'appendix', names: ['appendix', 'appendices', 'back matter', 'notes for later'], reason: 'The heading identifies material filed behind the main pitch.', multiline: true },
  { beat: 'contents', names: ['contents', 'table of contents'], reason: 'The label introduces an index to the rest of the material.', multiline: true },
  { beat: 'other-notes', names: ['subject', 'subject line', 'email subject', 'working notes', 'notes', 'your other notes', 'other notes', 'to do', 'todo', 'revision notes', 'open questions', 'questions for later'], reason: 'This is correspondence or working material to keep with the deck notes.', multiline: true },
];

export const patternRules = {
  characterLabel: {
    beat: 'character',
    pattern: /^(?:[Cc]haracter\s*:\s*\S.*|[\p{Lu}][\p{L}.'’\s-]{0,65}\s*\([^()\r\n]{1,45}\))$/u,
    reason: 'A character label or a name with a parenthetical introduces a profile.',
  },
  characterCard: {
    beat: 'character',
    pattern: /^(?:[\p{Lu}][\p{L}.'’ -]{0,65})\s*\((?:\d{1,3}s?|early\s+\d{2}s|mid-?\s*\d{2}s|late\s+\d{2}s)\)\s*[,–—-]\s*\S/u,
    reason: 'A name, age and description form a character card.',
  },
  episode: {
    beat: 'episode',
    pattern: /^(?:(?:episode|ep\.?|chapter|season)\s*(?:0*\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b|s\d{1,2}\s?e\d{1,3}\b)(?:\s+[^.!?]+)?$/i,
    reason: 'The heading names a specific episode, chapter or season.',
  },
  act: {
    beat: 'story',
    pattern: /^(?:act\s+)(?:[1-9]|i{1,3}|iv|v|one|two|three|four|five)$/i,
    reason: 'The heading names an act in the story.',
  },
  scene: {
    beat: 'story',
    pattern: /^(?:\*{0,2}(?:INT(?:\.?\s*\/\s*EXT)?|EXT(?:\.?\s*\/\s*INT)?|EST|I\s*\/\s*E)\.?\s+\S|\.(?!\.)[\p{Lu}\d][\p{Lu}\d\s./'’–—-]{2,})/u,
    reason: 'A Fountain scene heading starts a continuous passage of action and dialogue.',
  },
  note: {
    beat: 'other-notes',
    pattern: /^(?:(?:hi|hello|hey) (?:everyone|all|team|there)[,!\s]|(?:please\s+)?(?:put|send|file|copy)\s+the\s+(?:clean|next|revised|latest)\s+(?:draft|copy|version)\b|(?:maybe|note to self|remember to|start when|to do|todo|tbd|cut the|fix this|try opening|what was that|this is the (?:pass|rough|working) draft)\b|(?:re|fw|fwd):\s)/i,
    reason: 'This looks like an instruction for the next draft or part of the surrounding email.',
  },
  cover: {
    beat: 'cover',
    pattern: /^(?=.*\p{Lu})[\p{Lu}\p{M}\d'’&.,!?:\s-]+$/u,
    reason: 'The first short, isolated title-like line is a possible project title.',
  },
  titleCaseCover: {
    beat: 'cover',
    pattern: /^\p{Lu}[\p{L}\p{M}\d’'-]*(?:[ \t]+(?:\p{Lu}[\p{L}\p{M}\d’'-]*|\d+|a|an|and|as|at|but|by|for|from|in|of|on|or|the|to|with|without|&)){1,9}$/u,
    reason: 'A short title-case line above its own paragraph looks like the project title.',
  },
  logline: {
    beat: 'logline',
    pattern: /^[\p{Lu}“"‘'][\s\S]*[.!?][”"’']?$/u,
    reason: 'A single short sentence near the top reads like a possible logline.',
  },
} as const;

export const fallbackRules = {
  heading: { beat: 'other-notes', reason: 'This heading has no recognized pitch category, so its wording and copy stay together in your other notes.' },
  story: { beat: 'story', reason: 'This unlabeled prose reads as possible story material.' },
  notes: { beat: 'other-notes', reason: 'There is too little context to place this fragment confidently.' },
  emptyHeading: { beat: 'other-notes', reason: 'The heading has no copy under it, so its wording stays in your other notes.' },
  manual: { reason: 'You moved this block.' },
} as const;

export const copyInRuleCount = sectionRules.length + Object.keys(patternRules).length + Object.keys(fallbackRules).length;

export const namedBeats = [...new Set([...sectionRules.map(rule => rule.beat), ...Object.values(patternRules).map(rule => rule.beat)])];
export const supplementalPages = new Map(sectionRules.flatMap(({ beat, page }) => page ? [[beat, page] as const] : []));
