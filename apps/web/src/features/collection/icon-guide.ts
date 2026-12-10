// Which icons suit what (DS-27, TON-333): a guide of genres, moods and decades, each with the icons that fit it, best
// first. The picker reads a folder's name against it to suggest icons before anyone searches, and searches it. It only
// suggests: what is stored names the drawing, so the guide can change without touching anyone's folders.

import { containerIcons, searchKey, type ContainerIconName } from "@tonaris/domain";

import { iconName, iconWords } from "./container-glyphs";

/** The picker's shelves to browse, in its order. */
export const shelves = [
  { id: "rock", name: "Rock" },
  { id: "metal", name: "Metal" },
  { id: "electronic", name: "Electronic" },
  { id: "pop", name: "Pop" },
  { id: "rap", name: "Rap" },
  { id: "jazz", name: "Jazz and blues" },
  { id: "soul", name: "Soul and reggae" },
  { id: "folk", name: "Folk" },
  { id: "country", name: "Country" },
  { id: "classical", name: "Classical" },
  { id: "soundtracks", name: "Soundtracks" },
  { id: "moods", name: "Moods" },
  { id: "decades", name: "Decades" },
] as const;
export type Shelf = (typeof shelves)[number]["id"];

/** What a folder with this name, on this shelf, is short for: "Death" in Metal is death metal. */
const genreWord: Partial<Record<Shelf, string>> = {
  rock: "rock",
  metal: "metal",
  electronic: "electronic",
  pop: "pop",
  rap: "rap",
  jazz: "jazz",
  soul: "soul",
  folk: "folk",
  country: "country",
  classical: "classical",
  soundtracks: "soundtrack",
};

type Row = readonly [label: string, words: string, icons: readonly ContainerIconName[]];

// Each row: its label, the other names it goes by, its icons. A name marked = is an everyday word too, such as "black"
// or "power": outside its own shelf it counts only as a folder's whole name, so "Hard to find" isn't hard rock.
// A shelf's first row is the genre itself, which tops up its others' suggestions.
const guide: Record<Shelf, readonly Row[]> = {
  rock: [
    ["Rock", "рок, rock and roll", ["guitar", "pick", "amp", "lightning", "horns", "flying-v"]],
    [
      "Alternative rock",
      "=alternative, alt rock, альтернатива",
      ["cassette", "pedal", "guitar", "eye"],
    ],
    ["Arena rock", "=arena, stadium rock, aor", ["star", "lightning", "crown", "sparkles"]],
    ["Blues rock", "блюз рок", ["harmonica", "amp", "road", "snake"]],
    ["Britpop", "madchester, =mod, бритпоп", ["scooter", "umbrella", "coffee", "jukebox"]],
    ["=Emo", "midwest emo, screamo, эмо", ["broken-heart", "umbrella", "rose", "cat"]],
    [
      "Experimental rock",
      "=experimental, art rock, avant rock",
      ["spiral", "dice", "alien", "tuning-fork"],
    ],
    ["Folk rock", "фолк рок", ["acoustic-guitar", "harmonica", "castle", "pine"]],
    ["Glam rock", "glam, glam metal, глэм", ["star", "lips", "sparkles", "lightning"]],
    ["Grunge", "=seattle, гранж", ["umbrella", "amp", "broken-heart", "cassette"]],
    ["Hard rock", "=hard, хард рок", ["flying-v", "amp", "lightning", "snake"]],
    ["Heartland rock", "=heartland", ["road", "wheat", "harmonica", "star"]],
    [
      "Indie rock",
      "indie, инди, инди рок, независимая сцена, garage rock, lo fi rock",
      ["cassette", "sneaker", "cat", "headphones", "pedal"],
    ],
    ["Jam rock", "=jam, jam band", ["tape-reel", "mushroom", "sun", "campfire"]],
    ["New wave", "нью вейв, новая волна", ["tie", "shades", "sunset", "robot"]],
    ["Noise rock", "=noise, нойз", ["amp", "waveform", "pedal", "bomb"]],
    [
      "Post-punk",
      "post punk, coldwave, darkwave, пост панк",
      ["pulsar", "tie", "city", "umbrella"],
    ],
    ["Post-rock", "post rock, math rock, пост рок", ["mountain", "wave", "whale", "planet"]],
    [
      "Prog rock",
      "progressive rock, progressive, prog, прог рок",
      ["prism", "crystal-ball", "planet", "castle", "hourglass"],
    ],
    [
      "Psychedelic rock",
      "psychedelic, psychadelic, psych, acid rock, психоделия",
      ["mushroom", "spiral", "lava-lamp", "eye"],
    ],
    [
      "Punk",
      "punk rock, hardcore, hardcore punk, панк, панк рок",
      ["safety-pin", "megaphone", "skateboard", "bomb"],
    ],
    ["Pop punk", "skate punk", ["skateboard", "sneaker", "cherries", "safety-pin"]],
    ["Roots rock", "=roots", ["wheat", "cowboy-boot", "harmonica", "pine"]],
    ["Shoegaze", "шугейз, nu gaze", ["pedal", "jellyfish", "moth", "cloud"]],
    ["Slowcore", "sadcore", ["snail", "moon", "hourglass", "candles"]],
    ["Soft rock", "yacht rock, easy listening", ["yacht", "cocktail", "sun", "rose"]],
    ["Southern rock", "=southern", ["cowboy-boot", "snake", "harmonica", "road"]],
    ["Surf rock", "=surf", ["wave", "palm", "sun", "scooter"]],
    ["Rockabilly", "50s rock", ["dice", "cherries", "jukebox", "scooter"]],
    ["Space rock", "космический рок", ["rocket", "astronaut", "planet", "ufo"]],
    [
      "Russian rock",
      "русский рок, =russian, магнитиздат",
      ["tape-reel", "cassette", "guitar", "campfire", "microphone"],
    ],
  ],
  metal: [
    ["Metal", "метал, heavy music", ["horns", "skull", "flying-v", "axe", "lightning", "amp"]],
    [
      "Avant-garde metal",
      "avant metal, =avant, experimental metal",
      ["masks", "spiral", "gothic-window", "eye", "dice"],
    ],
    ["Black metal", "=black, блэк", ["pine", "candles", "bat", "moon", "gothic-window"]],
    ["Blackgaze", "post black", ["moth", "rose", "sun", "cloud", "pine"]],
    ["Death metal", "=death, дэт", ["skull", "coffin", "axe", "snake", "bat"]],
    ["Death-doom", "death doom, funeral doom", ["coffin", "candles", "hourglass", "bell", "skull"]],
    ["Djent", "math metal", ["cog", "pedal", "lightning", "drum-pads", "alien"]],
    ["Doom metal", "doom, дум", ["bell", "hourglass", "coffin", "candles", "amp"]],
    [
      "Folk metal",
      "viking metal, pagan metal",
      ["drinking-horn", "axe", "campfire", "harp", "pine"],
    ],
    ["Gothic metal", "gothic, goth, готика", ["gothic-window", "rose", "bat", "candles"]],
    [
      "Heavy metal",
      "=heavy, nwobhm, traditional metal, хэви",
      ["flying-v", "horns", "lightning", "amp", "crown"],
    ],
    ["Industrial metal", "neue deutsche harte", ["cog", "robot", "bomb", "megaphone"]],
    [
      "Melodic death metal",
      "melodic death, melodeath, gothenburg",
      ["wave", "sword", "moon", "skull", "axe"],
    ],
    ["Metalcore", "deathcore, hardcore metal", ["broken-heart", "bomb", "snake", "lightning"]],
    ["Nu metal", "=nu, ню метал, rap metal", ["sneaker", "turntable", "dice", "skateboard"]],
    ["Post-metal", "post metal, atmospheric sludge", ["whale", "mountain", "wave", "hourglass"]],
    [
      "Power metal",
      "=power, speed metal, symphonic metal, пауэр",
      ["sword", "castle", "crown", "crystal-ball"],
    ],
    ["Prog metal", "progressive metal, прог метал", ["prism", "hourglass", "planet", "eye"]],
    [
      "Progressive black metal",
      "progressive black, atmospheric black metal",
      ["moon", "spiral", "crystal-ball", "planet", "pine"],
    ],
    [
      "Progressive death metal",
      "progressive death, prog death",
      ["snake", "spiral", "skull", "planet"],
    ],
    ["Sludge", "sludge metal", ["snail", "amp", "snake", "whale"]],
    [
      "Stoner",
      "stoner metal, stoner rock, desert rock",
      ["cactus", "mushroom", "amp", "ufo", "sunset"],
    ],
    [
      "Technical death metal",
      "technical death, tech death",
      ["alien", "robot", "metronome", "skull", "cog"],
    ],
    [
      "Thrash metal",
      "thrash, crossover, трэш",
      ["bomb", "sneaker", "lightning", "skull", "skateboard"],
    ],
  ],
  electronic: [
    [
      "Electronic",
      "electronica, электроника",
      ["synth", "knob", "waveform", "drum-pads", "robot", "headphones"],
    ],
    ["Ambient", "эмбиент, soundscape", ["cloud", "moon", "wave", "jellyfish", "planet", "whale"]],
    [
      "Big beat and rave",
      "big beat, rave, =acid, acid house, breakbeat",
      ["smiley", "speaker", "bomb", "lightning", "drum-pads"],
    ],
    [
      "=House",
      "хаус, deep house, disco house",
      ["house", "mirror-ball", "record", "speaker", "smiley"],
    ],
    [
      "IDM and experimental",
      "idm, experimental electronic, glitch",
      ["spiral", "knob", "robot", "eye", "alien", "cog"],
    ],
    [
      "Industrial and EBM",
      "industrial electronic, ebm, dark electro",
      ["cog", "robot", "bomb", "speaker", "lightning"],
    ],
    [
      "Jungle and UK bass",
      "=jungle, uk bass, drum and bass, dnb, dubstep, garage uk",
      ["leaf", "speaker", "snake", "turntable", "bat"],
    ],
    [
      "Electronic pioneers",
      "=pioneers, krautrock, berlin school, early electronic",
      ["tape-reel", "knob", "robot", "waveform", "rocket"],
    ],
    ["Synthwave", "retrowave, outrun, vaporwave", ["sunset", "palm", "road", "city", "gamepad"]],
    ["Techno", "техно, minimal techno", ["drum-pads", "speaker", "waveform", "headphones", "cog"]],
    [
      "Trance and EDM",
      "trance, edm, psytrance, транс",
      ["sun", "eye", "star", "rocket", "waveform"],
    ],
    [
      "Trip-hop and downtempo",
      "trip hop, downtempo, chillout, трип хоп",
      ["city", "umbrella", "coffee", "turntable", "headphones"],
    ],
    [
      "Lo-fi",
      "lofi, study beats, chillhop",
      ["coffee", "cat", "cassette", "headphones", "umbrella"],
    ],
    ["=Electro", "electro funk, breakdance", ["robot", "boombox", "drum-pads", "lightning"]],
  ],
  pop: [
    ["Pop", "поп, popular", ["shades", "star", "jukebox", "popsicle", "heart", "microphone"]],
    ["Art pop", "=art", ["lips", "masks", "eye", "prism"]],
    ["Baroque pop", "chamber pop, orchestral pop", ["rose", "harp", "quill", "crown"]],
    ["Disco", "диско, italo, nu disco", ["mirror-ball", "roller-skate", "shades", "star"]],
    ["Dream pop", "=dream, =ethereal", ["moon", "cloud", "jellyfish", "moth"]],
    [
      "Electropop and hyperpop",
      "electropop, hyperpop",
      ["lightning", "popsicle", "synth", "sparkles", "robot"],
    ],
    ["French pop", "chanson, =french, ye ye, шансон", ["rose", "coffee", "lips", "accordion"]],
    ["Indie pop", "twee, bedroom pop, инди поп", ["cherries", "cat", "umbrella", "cassette"]],
    ["J-pop", "j pop, city pop, =japanese", ["sparkles", "cat", "headphones", "popsicle", "city"]],
    ["K-pop", "k pop, =korean", ["heart", "crown", "sparkles", "star"]],
    [
      "Mainstream",
      "mainstream pop, top 40, =charts, =hits, =хиты",
      ["star", "radio", "jukebox", "microphone"],
    ],
    ["Synth-pop", "synth pop, синти поп", ["synth", "tie", "sunset", "lips"]],
  ],
  rap: [
    [
      "Rap",
      "hip hop, hiphop, рэп, хип хоп",
      ["chain", "microphone", "boombox", "turntable", "crown", "sneaker"],
    ],
    [
      "Abstract and underground rap",
      "=abstract, =underground, abstract hip hop",
      ["masks", "eye", "spiral", "headphones"],
    ],
    ["Auteur rap", "=auteurs, concept rap", ["crown", "quill", "masks", "microphone"]],
    [
      "Conscious and political rap",
      "=conscious, =political, conscious rap, political rap",
      ["megaphone", "peace", "quill", "microphone"],
    ],
    [
      "Experimental and noise rap",
      "experimental rap, noise rap, industrial hip hop",
      ["bomb", "robot", "waveform", "speaker"],
    ],
    [
      "Indie and folk rap",
      "indie rap, folk rap",
      ["cassette", "umbrella", "acoustic-guitar", "coffee"],
    ],
    [
      "Jazz rap and boom bap",
      "jazz rap, boom bap, jazz rap boom bap",
      ["trumpet", "drum-pads", "record", "saxophone", "turntable"],
    ],
    [
      "Old school rap",
      "=old school, =origins, origins old school, =golden age",
      ["boombox", "turntable", "sneaker", "radio"],
    ],
    [
      "UK and international rap",
      "grime, uk rap, =international, uk drill",
      ["city", "planet", "crown", "umbrella"],
    ],
    ["=Trap", "southern rap, drill, трэп", ["dice", "chain", "snake", "speaker"]],
  ],
  jazz: [
    ["Jazz", "джаз", ["saxophone", "trumpet", "cocktail", "piano", "cat", "drum"]],
    ["Bebop", "hard bop, bop", ["trumpet", "saxophone", "drum", "city"]],
    ["Cool jazz", "=cool, west coast jazz", ["cocktail", "trumpet", "moon", "shades"]],
    [
      "Swing and big band",
      "swing, big band",
      ["trumpet", "gramophone", "drum", "sparkles", "microphone"],
    ],
    ["Free jazz", "avant garde jazz, spiritual jazz", ["spiral", "saxophone", "eye", "planet"]],
    ["=Fusion", "jazz fusion, jazz funk", ["synth", "planet", "saxophone", "lightning"]],
    [
      "Bossa nova",
      "bossa, samba, brazil, mpb",
      ["palm", "acoustic-guitar", "sun", "wave", "maracas"],
    ],
    [
      "=Latin",
      "salsa, cumbia, latin jazz, mariachi",
      ["maracas", "trumpet", "palm", "rose", "djembe"],
    ],
    [
      "Blues",
      "блюз, delta blues, chicago blues",
      ["harmonica", "road", "gramophone", "acoustic-guitar", "snake", "dice"],
    ],
  ],
  soul: [
    [
      "Soul and R&B",
      "soul, r b, rnb, motown, neo soul",
      ["heart", "microphone", "rose", "lips", "record"],
    ],
    ["Funk", "фанк, p funk", ["roller-skate", "mirror-ball", "shades", "lightning", "sneaker"]],
    [
      "Reggae and dub",
      "reggae, dub, ska, dancehall, регги",
      ["sun", "palm", "speaker", "leaf", "radio"],
    ],
    ["Afrobeat", "afrobeats, highlife", ["djembe", "trumpet", "sun", "maracas"]],
  ],
  folk: [
    [
      "Folk",
      "фолк, народная, folk music",
      ["acoustic-guitar", "campfire", "harmonica", "banjo", "wheat", "pine"],
    ],
    [
      "Americana",
      "roots folk, alt country",
      ["road", "wheat", "banjo", "harmonica", "acoustic-guitar"],
    ],
    [
      "British and Irish folk",
      "british folk, irish folk, celtic, кельтская",
      ["harp", "violin", "accordion", "castle", "campfire"],
    ],
    [
      "Folk revival",
      "protest song, greenwich village",
      ["harmonica", "peace", "acoustic-guitar", "megaphone", "banjo"],
    ],
    ["Folk-pop", "folk pop", ["sun", "acoustic-guitar", "cherries", "heart"]],
    ["Indie folk", "инди фолк", ["pine", "moth", "campfire", "mountain", "cat"]],
    ["Laurel Canyon", "west coast folk", ["sun", "rose", "acoustic-guitar", "mountain", "palm"]],
    [
      "Singer-songwriter",
      "singer songwriter, бардовская, барды, авторская песня, поэтическая традиция, poetry",
      ["quill", "acoustic-guitar", "candles", "hourglass", "coffee"],
    ],
    [
      "=World",
      "world music, этника, african, balkan",
      ["djembe", "accordion", "maracas", "sun", "lyre"],
    ],
  ],
  country: [
    ["Country", "кантри", ["cowboy-boot", "cowboy-hat", "wheat", "horseshoe", "banjo", "road"]],
    [
      "Classic country",
      "honky tonk, nashville",
      ["cowboy-hat", "wheat", "acoustic-guitar", "cowboy-boot", "horseshoe", "jukebox"],
    ],
    ["Outlaw country", "=outlaw", ["horseshoe", "cactus", "road", "cowboy-hat", "skull"]],
    ["Bluegrass", "appalachian", ["banjo", "violin", "mountain", "wheat"]],
  ],
  classical: [
    [
      "Classical",
      "=academic, академическая музыка, классика, классическая",
      ["lyre", "violin", "piano", "quill", "harp", "metronome"],
    ],
    [
      "Baroque",
      "baroque classical, барокко",
      ["quill", "lyre", "violin", "harp", "crown", "candles"],
    ],
    [
      "Classical era",
      "classical classical, viennese",
      ["violin", "piano", "crown", "quill", "lyre", "harp"],
    ],
    [
      "=Romantic",
      "romantic classical, романтизм",
      ["piano", "rose", "moon", "candles", "violin", "umbrella"],
    ],
    [
      "Modern classical",
      "=modern, 20th century",
      ["metronome", "piano", "tuning-fork", "prism", "cog"],
    ],
    [
      "Postmodern",
      "postmodern classical, avant garde classical, serialism",
      ["spiral", "dice", "tuning-fork", "hourglass", "eye"],
    ],
    [
      "Contemporary classical",
      "=contemporary, =new music, neoclassical",
      ["tuning-fork", "cloud", "gothic-window", "hourglass", "wave", "pulsar"],
    ],
    ["Minimalism", "=minimal, drone", ["hourglass", "metronome", "spiral", "pulsar"]],
    ["Opera", "опера, aria", ["masks", "rose", "candles", "crown", "lips"]],
    [
      "Choral and sacred",
      "choral, =sacred, gregorian, gospel",
      ["gothic-window", "candles", "bell", "lyre"],
    ],
  ],
  soundtracks: [
    [
      "Soundtrack",
      "ost, =score, film score, саундтрек, soundtracks",
      ["film", "clapperboard", "film-camera", "masks", "star"],
    ],
    ["Anime", "аниме, anime soundtrack", ["sparkles", "cat", "robot", "sword", "moon"]],
    [
      "Games",
      "=game, video game, videogame, chiptune, игры",
      ["gamepad", "ufo", "castle", "dice", "sword"],
    ],
    ["Musicals", "musical, broadway, мюзикл", ["masks", "star", "lips", "crown"]],
  ],
  moods: [
    [
      "Sad songs",
      "sad, melancholy, =rain, =rainy, heartbreak, грустное, breakup, autumn",
      ["umbrella", "broken-heart", "moon", "snail"],
    ],
    [
      "Late nights",
      "night, late night, midnight, ночь, sleep, сон",
      ["moon", "city", "bat", "coffee"],
    ],
    [
      "Parties",
      "party, =dance, вечеринка, weekend, =club",
      ["mirror-ball", "cocktail", "smiley", "speaker"],
    ],
    [
      "Happy songs",
      "happy, =joy, feel good, morning, радость",
      ["sun", "smiley", "cherries", "popsicle"],
    ],
    [
      "Rage and workouts",
      "angry, =rage, aggressive, workout, gym, =running",
      ["bomb", "lightning", "axe", "sneaker"],
    ],
    ["Summer", "=beach, holiday, лето, =sea, =море", ["popsicle", "palm", "wave", "sun"]],
    ["Winter", "christmas, snow, зима, новый год", ["pine", "bell", "candles", "moon"]],
    [
      "Road trips",
      "road trip, driving, =car, =дорога, =travel",
      ["road", "radio", "scooter", "cactus"],
    ],
    [
      "=Space",
      "=cosmic, космос, sci fi, =stars",
      ["planet", "rocket", "astronaut", "ufo", "alien"],
    ],
    ["Love songs", "=love, =любовь, wedding, =romance", ["heart", "rose", "lips", "candles"]],
    [
      "=Focus",
      "study, =work, =reading, =calm, =работа",
      ["coffee", "headphones", "cloud", "metronome"],
    ],
    ["Horror", "halloween, =dark, spooky, scary, ужасы", ["ghost", "bat", "coffin", "skull"]],
    ["Fantasy", "medieval, dungeon synth, magic", ["castle", "sword", "crystal-ball", "candles"]],
    [
      "Favorites",
      "best, favourite, =top, любимое, избранное",
      ["heart", "star", "crown", "sparkles"],
    ],
    [
      "=Animals",
      "=animal, creatures",
      ["cat", "snake", "whale", "bat", "moth", "snail", "jellyfish"],
    ],
    ["Live albums", "live, concert, bootleg, концерты", ["microphone", "tape-reel", "amp", "star"]],
  ],
  decades: [
    [
      "1920s to 1950s",
      "1920s, 1930s, 1940s, 1950s, 20 s, 30 s, 40 s, 50 s, 50s, 40s, 30s, 78 rpm, old recordings, ретро",
      ["gramophone", "radio", "jukebox", "trumpet"],
    ],
    [
      "1960s",
      "60 s, 60s, 60 е, sixties, шестидесятые",
      ["peace", "lava-lamp", "scooter", "record"],
    ],
    ["1970s", "70 s, 70s, 70 е, seventies", ["mirror-ball", "lava-lamp", "roller-skate", "record"]],
    [
      "1980s",
      "80 s, 80s, 80 е, eighties, 1980 1990 е, 1980 е, восьмидесятые",
      ["cassette", "boombox", "sunset", "tie"],
    ],
    [
      "1990s",
      "90 s, 90s, 90 е, nineties, 1990 е, девяностые",
      ["gamepad", "sneaker", "smiley", "cassette"],
    ],
    [
      "2000s and later",
      "2000s, 00s, 2010s, 2000 2010 е, 2000 е, 2010 е, 2020 е, 2020s, нулевые",
      ["headphones", "speaker", "star", "waveform"],
    ],
  ],
};

export type GuideEntry = { label: string; shelf: Shelf; icons: readonly ContainerIconName[] };
type Keyed = GuideEntry & { keys: readonly { words: readonly string[]; everyday: boolean }[] };

const skipped = new Set(["and", "the", "of", "music", "и", "музыка"]);

/** A name's words, folded as the app's names are (TS-12), without those that say nothing here, unless it has no other. */
function wordsOf(text: string): string[] {
  const words = searchKey(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const telling = words.filter((word) => !skipped.has(word));
  return telling.length > 0 ? telling : words;
}

const entries: readonly Keyed[] = shelves.flatMap(({ id: shelf }) =>
  guide[shelf].map(([label, words, icons]) => ({
    label: label.replace(/^=/, ""),
    shelf,
    icons,
    keys: [label, ...words.split(", ")].map((key) => ({
      words: wordsOf(key),
      everyday: key.startsWith("="),
    })),
  })),
);

const same = (a: readonly string[], b: readonly string[]) => a.join(" ") === b.join(" ");
const within = (part: readonly string[], all: readonly string[]) =>
  part.every((word) => all.includes(word));

/** How well a name's words name an entry: 100 for all of one of its names, less for a name inside a longer one. */
function nameScore({ keys }: Keyed, words: readonly string[], atHome: boolean): number {
  let best = 0;
  for (const key of keys) {
    if (same(key.words, words)) return 100;
    if ((atHome || !key.everyday) && within(key.words, words)) {
      best = Math.max(best, 50 + 6 * Math.min(key.words.length, 4));
    }
  }
  return best;
}

/** The entry a folder or list called `name` is about, under one about `above`; undefined when its name says nothing. */
function entryFor(name: string, above: GuideEntry | undefined): GuideEntry | undefined {
  const words = wordsOf(name);
  if (words.length === 0) return undefined;
  const genre = above && genreWord[above.shelf];
  let best: GuideEntry | undefined;
  let bestScore = 0;
  for (const entry of entries) {
    const atHome = entry.shelf === above?.shelf;
    let score = nameScore(entry, words, atHome);
    if (atHome && entry !== above) {
      if (genre && nameScore(entry, [...words, genre], false) === 100) score = 101;
      if (score > 0) score += 12;
    }
    // A genre wins over a mood: "Sad jazz" is jazz.
    if (entry.shelf === "moods") score -= 5;
    if (score > bestScore) [best, bestScore] = [entry, score];
  }
  return best;
}

/**
 * What suits the last of `path`, the names from the top folder down: what its own name is about, or else its nearest
 * folder's that is about something. Undefined when none is.
 */
export function guideFor(path: readonly string[]): GuideEntry | undefined {
  let above: GuideEntry | undefined;
  for (const name of path) above = entryFor(name, above) ?? above;
  return above;
}

/** How many icons are suggested at a time. */
export const suggestionCount = 6;

/** An entry's icons, topped up from its genre's. Moods and decades have no genre above them. */
export function suggestionsOf({ icons, shelf }: GuideEntry): ContainerIconName[] {
  const genre = genreWord[shelf] ? (guide[shelf][0]?.[2] ?? []) : [];
  return [...new Set([...icons, ...genre])].slice(0, suggestionCount);
}

const weights = [6, 4, 3, 2, 1, 1];

/** A shelf's icons: those that fit the most of its entries, and fit them best, first. */
export function iconsOn(shelf: Shelf): ContainerIconName[] {
  const scores = new Map<ContainerIconName, number>();
  for (const [, , icons] of guide[shelf]) {
    icons.forEach((icon, at) => scores.set(icon, (scores.get(icon) ?? 0) + (weights[at] ?? 1)));
  }
  return [...scores].toSorted(([, a], [, b]) => b - a).map(([icon]) => icon);
}

/** What an icon suits, best first: the skull, "Death metal", "Metal", "Progressive death metal". */
export function suitsOf(icon: ContainerIconName): string[] {
  return entriesWith(icon).map(({ label }) => label);
}

function entriesWith(icon: ContainerIconName): GuideEntry[] {
  return entries
    .filter(({ icons }) => icons.includes(icon))
    .toSorted((a, b) => a.icons.indexOf(icon) - b.icons.indexOf(icon));
}

const begins = (typed: readonly string[], words: readonly string[]) =>
  typed.every((start) => words.some((word) => word.startsWith(start)));

/** How well what was typed finds an entry. The last word may be half typed, so words match by their start. */
function searchScore(entry: Keyed, typed: readonly string[], shelf: Shelf | undefined): number {
  const genre = entry.shelf === shelf ? genreWord[entry.shelf] : undefined;
  if (genre && entry.keys.some(({ words }) => same(words, [...typed, genre]))) return 101;
  let best = 0;
  entry.keys.forEach(({ words }, at) => {
    let score = 0;
    if (same(words, typed)) score = 100;
    else if (words.join(" ").startsWith(typed.join(" "))) score = 84;
    else if (begins(typed, words)) score = 72;
    else if (within(words, typed)) score = 50 + 6 * Math.min(words.length, 4);
    // Its label over its other names.
    if (score > 0 && at === 0) score += 1;
    best = Math.max(best, score);
  });
  return best;
}

const iconKeys = containerIcons.map((icon) => {
  const name = wordsOf(iconName(icon));
  return { icon, name, words: [...name, ...wordsOf(iconWords(icon))] };
});

/** How well what was typed names an icon: 3 for its name, 2 for part of it, 1 for another of its words. */
function drawingScore({ name, words }: (typeof iconKeys)[number], typed: readonly string[]) {
  if (same(name, typed)) return 3;
  if (name.join(" ").startsWith(typed.join(" ")) || within(typed, name)) return 2;
  return typed.join("").length > 2 && begins(typed, words) ? 1 : 0;
}

export type Found = {
  /** The entry the typed words name; undefined when they name icons themselves. */
  entry: GuideEntry | undefined;
  /** The best icons, at most `suggestionCount`. */
  best: ContainerIconName[];
  /** The icons of what is close to it, the closest first. */
  related: ContainerIconName[];
};

/**
 * Finds icons by a genre, a mood, a decade or what they draw (FR-01.20, TON-333). `shelf` is the folder's own: typing
 * "indie" under Pop is about indie pop. Undefined when nothing matches.
 */
export function findIcons(query: string, shelf?: Shelf): Found | undefined {
  const typed = wordsOf(query);
  if (typed.length === 0) return undefined;
  const found = entries
    .map((entry) => ({ entry, score: searchScore(entry, typed, shelf) }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score);
  const drawn = iconKeys
    .map((key) => ({ icon: key.icon, score: drawingScore(key, typed) }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score);
  const [top] = found;
  const [first] = drawn;
  if (!top && !first) return undefined;

  // An icon called what was typed comes before a genre that only starts with it: "star" isn't "stars".
  const byName = first !== undefined && (!top || (top.score < 100 && first.score >= 2));
  const close = found.map(({ entry }) => entry);
  const icons = drawn.map(({ icon }) => icon);
  const best = byName || !top ? icons.slice(0, suggestionCount) : suggestionsOf(top.entry);
  const beyond = byName
    ? [...icons, ...close.flatMap((entry) => entry.icons), ...besides(first.icon)]
    : [...icons, ...close.slice(1, 7).flatMap((entry) => entry.icons)];
  return {
    entry: byName ? undefined : top?.entry,
    best,
    related: [...new Set(beyond)].filter((icon) => !best.includes(icon)),
  };
}

/** The icons that keep company with one, in what it suits best. */
function besides(icon: ContainerIconName): ContainerIconName[] {
  return entriesWith(icon)
    .slice(0, 6)
    .flatMap(({ icons }) => icons);
}
