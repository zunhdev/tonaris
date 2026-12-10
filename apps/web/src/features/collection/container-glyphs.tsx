// Folder and list icons (DS-27, TON-306, TON-332): a glyph and a name for each of the domain's `containerIcons`. The
// glyphs are our own drawings (`container-drawings.ts`), made into Lucide icons, so they take the same props, size and
// fill as the folder and list glyphs they stand in for.

import { createLucideIcon, type LucideIcon } from "lucide-react";

import { containerIcons, type ContainerIconName } from "@tonaris/domain";

import { drawings, type Drawing, type Part } from "./container-drawings";

/** Lucide's stroke on its 24 grid, at the width the app draws its icons (DS-19). */
const stroke = 1.5;

function glyph(name: ContainerIconName, { placed, scale = 1, parts }: Drawing): LucideIcon {
  const transform = [placed, scale === 1 ? undefined : `scale(${scale})`].filter(Boolean).join(" ");
  // A shrunk drawing's strokes are widened by as much, so they match the others'.
  const width = (wanted: number) => Math.round((wanted / scale) * 100) / 100;
  return createLucideIcon(
    name,
    parts.map((part, at) => [
      "path",
      { ...painted(part, width), ...(transform && { transform }), key: `${at}` },
    ]),
  );
}

/** A part's attributes. The body and the tint take the glyph's own fill, which is none without a color. */
function painted([kind, d, options]: Part, width: (wanted: number) => number) {
  if (kind === "tint") return { d, stroke: "none" };
  if (kind === "solid") {
    const edge = options ? { strokeWidth: width(options.edge) } : { stroke: "none" };
    return { d, fill: "currentColor", ...edge };
  }
  if (kind === "dots") {
    const strokeDasharray = `0 ${options.gap}`;
    return { d, fill: "none", strokeWidth: width(options.width), strokeDasharray };
  }
  const strokeWidth = width(options?.width ?? stroke);
  return kind === "body" ? { d, strokeWidth } : { d, fill: "none", strokeWidth };
}

/** What each icon draws. */
export const iconGlyphs: Readonly<Record<string, LucideIcon>> = Object.fromEntries(
  containerIcons.map((name) => [name, glyph(name, drawings[name])]),
);

/** Each icon's name, and the other words the picker finds it by (TON-333). */
const named: Record<ContainerIconName, readonly [name: string, words: string]> = {
  lyre: ["Lyre", "ancient greek, strings, orchestra"],
  violin: ["Violin", "fiddle, strings, cello, orchestra"],
  piano: ["Grand piano", "piano, keys, keyboard"],
  "acoustic-guitar": ["Acoustic guitar", "guitar, unplugged, strings"],
  guitar: ["Electric guitar", "electric, strat"],
  "flying-v": ["Flying V", "guitar, electric guitar"],
  banjo: ["Banjo", "strings, picking"],
  harp: ["Harp", "strings, angel"],
  saxophone: ["Saxophone", "horn, brass, reed"],
  trumpet: ["Trumpet", "horn, brass"],
  accordion: ["Accordion", "squeezebox, polka"],
  harmonica: ["Harmonica", "mouth harp"],
  djembe: ["Djembe", "hand drum, percussion, drum"],
  drum: ["Snare drum", "drum, drums, percussion, sticks"],
  maracas: ["Maracas", "shaker, percussion"],
  synth: ["Synth", "synthesizer, keys, keyboard"],
  microphone: ["Microphone", "mic, vocals, singer, karaoke"],
  "tuning-fork": ["Tuning fork", "pitch, tone"],
  metronome: ["Metronome", "tempo, time, practice"],
  turntable: ["Turntable", "dj, record player, deck"],
  record: ["Record", "vinyl, disc, lp, album"],
  cassette: ["Cassette", "tape, mixtape"],
  "tape-reel": ["Tape reel", "reel, tape, studio, recording"],
  boombox: ["Boombox", "ghetto blaster, stereo"],
  jukebox: ["Jukebox", "diner, bar"],
  gramophone: ["Gramophone", "phonograph, victrola"],
  radio: ["Radio", "fm, broadcast"],
  headphones: ["Headphones", "listening, earphones"],
  speaker: ["Speaker", "bass, sound system, monitor"],
  amp: ["Amplifier", "amp, stack, fuzz"],
  pedal: ["Effects pedal", "distortion, fuzz, stompbox"],
  knob: ["Filter knob", "dial, modular"],
  "drum-pads": ["Drum pads", "sampler, mpc, sequencer, buttons"],
  waveform: ["Waveform", "sound wave, audio"],
  pick: ["Guitar pick", "plectrum"],
  pulsar: ["Pulsar waves", "signal, radio waves"],
  megaphone: ["Megaphone", "protest, shout, loud"],
  clapperboard: ["Clapperboard", "film, movie, cinema, slate"],
  film: ["Film", "movie, cinema, score"],
  "film-camera": ["Film camera", "movie, cinema, camera"],
  gamepad: ["Game console", "gamepad, game boy, gaming, handheld"],
  horns: ["Horns", "hand, metal sign, devil horns"],
  skull: ["Skull", "bones, dead, skeleton"],
  ghost: ["Ghost", "spirit, haunted"],
  alien: ["Alien", "et, extraterrestrial"],
  robot: ["Robot", "machine, android"],
  astronaut: ["Astronaut", "helmet, cosmonaut"],
  smiley: ["Acid smiley", "smile, face, acid"],
  eye: ["Eye", "vision, see"],
  lips: ["Lips", "mouth, kiss"],
  masks: ["Mask", "masks, masquerade, theater, theatre"],
  cat: ["Cat", "kitten, animal"],
  bat: ["Bat", "vampire, animal"],
  snake: ["Snake", "serpent, animal"],
  moth: ["Moth", "butterfly, insect, wings"],
  whale: ["Whale", "sea, ocean, animal"],
  jellyfish: ["Jellyfish", "sea, ocean, animal"],
  snail: ["Snail", "slow, shell, animal"],
  pine: ["Pine and moon", "forest, trees, woods, fir"],
  mountain: ["Mountain", "peak, alps, nature"],
  wave: ["Wave", "sea, ocean, water"],
  campfire: ["Campfire", "fire, flame"],
  palm: ["Palm", "tree, tropical, beach"],
  cactus: ["Cactus", "desert"],
  leaf: ["Leaf", "plant, tree, nature"],
  wheat: ["Wheat", "field, farm, harvest"],
  rose: ["Rose", "flower"],
  mushroom: ["Mushroom", "fungus, trip"],
  cloud: ["Cloud", "sky, fog, mist"],
  sun: ["Sun", "sunny, light"],
  moon: ["Moon", "crescent, stars, dark"],
  sunset: ["Sunset", "retro sun, sunrise"],
  planet: ["Planet", "saturn, rings"],
  ufo: ["UFO", "flying saucer, spaceship"],
  road: ["Road", "open road, highway, route"],
  city: ["City", "buildings, downtown, urban, town"],
  house: ["House", "home, speaker"],
  castle: ["Castle", "tower, fortress"],
  "gothic-window": ["Gothic window", "church, cathedral, arch"],
  yacht: ["Yacht", "boat, sail, ship"],
  "cowboy-hat": ["Cowboy hat", "western"],
  "cowboy-boot": ["Cowboy boot", "western, shoe"],
  sneaker: ["Sneaker", "shoe, trainers, basketball"],
  "roller-skate": ["Roller skate", "skating, rink"],
  skateboard: ["Skateboard", "skate, deck"],
  scooter: ["Scooter", "moped, vespa"],
  tie: ["Tie", "suit, office"],
  shades: ["Heart shades", "sunglasses, glasses"],
  chain: ["Chain", "gold, medallion, jewelry"],
  crown: ["Crown", "king, queen, royal"],
  "mirror-ball": ["Mirror ball", "disco ball, dance floor"],
  "lava-lamp": ["Lava lamp", "lamp"],
  dice: ["Dice", "luck, casino, chance"],
  cocktail: ["Cocktail", "martini, bar, drink, lounge"],
  coffee: ["Coffee", "cup, cafe, tea"],
  cherries: ["Cherries", "fruit, sweet"],
  popsicle: ["Popsicle", "ice cream, ice lolly, sweet"],
  star: ["Star", "famous, rating"],
  heart: ["Heart", "love, like"],
  "broken-heart": ["Broken heart", "breakup"],
  sparkles: ["Sparkles", "shine, magic, glitter"],
  spiral: ["Spiral", "hypnosis, swirl, vortex"],
  lightning: ["Lightning", "thunder, electricity, power, energy"],
  peace: ["Peace sign", "hippie"],
  "safety-pin": ["Safety pin", "pin"],
  quill: ["Quill", "feather, writing, pen, poet"],
  bell: ["Tolling bell", "church"],
  candles: ["Candles", "candle, candelabra"],
  coffin: ["Coffin", "grave, funeral, dead"],
  sword: ["Sword", "blade, knight, battle"],
  axe: ["Battle axe", "viking, weapon"],
  "drinking-horn": ["Drinking horn", "viking, mead, beer"],
  hourglass: ["Hourglass", "time, sand, slow"],
  horseshoe: ["Horseshoe", "luck, horse"],
  "crystal-ball": ["Crystal ball", "fortune, magic, wizard"],
  prism: ["Prism", "rainbow, light, triangle"],
  umbrella: ["Umbrella", "rain"],
  bomb: ["Bomb", "explosion"],
  cog: ["Cog", "gear, machine, factory"],
  rocket: ["Rocket", "launch, spaceship"],
};

/** An icon's name, as the picker and the activity log say it. */
export const iconName = (icon: ContainerIconName) => named[icon][0];

/** The other words an icon is found by. */
export const iconWords = (icon: ContainerIconName) => named[icon][1];

/** What the icons draw, in the domain's order: each kind's title and the first of its icons. */
const kinds: readonly [title: string, first: ContainerIconName][] = [
  ["Instruments", "lyre"],
  ["Gear and records", "turntable"],
  ["Characters and creatures", "horns"],
  ["Places and nature", "pine"],
  ["Style and nights out", "cowboy-hat"],
  ["Symbols and relics", "star"],
];

/** Every icon, by what it draws. */
export const iconKinds = kinds.map(([title, first], at) => {
  const next = kinds[at + 1];
  return {
    title,
    icons: containerIcons.slice(
      containerIcons.indexOf(first),
      next && containerIcons.indexOf(next[1]),
    ),
  };
});
