/**
 * The lettering each tone is written in, on the homepage and in signature images.
 * The JSON, text and HTML replies are plain words with no font.
 *
 * A tone with no entry is written in the default hand, so adding a tone is still
 * just adding a text file. To give one its own hand, add a line here with any
 * Google Fonts family. `scale` evens out families that run large or small.
 */
export interface Hand {
  family: string;
  scale: number;
}

export const DEFAULT_HAND: Hand = { family: "Caveat", scale: 1.1 };

export const HANDS: Record<string, Hand> = {
  academic: { family: "La Belle Aurore", scale: 1 },
  apocalyptic: { family: "Metal Mania", scale: 1 },
  bureaucratic: { family: "Cutive Mono", scale: 0.78 },
  business: { family: "Mr Dafoe", scale: 1.1 },
  coach: { family: "Permanent Marker", scale: 0.86 },
  conspiracy: { family: "Reenie Beanie", scale: 1.25 },
  cowboy: { family: "Rye", scale: 0.8 },
  cryptic: { family: "Uncial Antiqua", scale: 0.82 },
  "existential-dread": { family: "Nothing You Could Do", scale: 0.86 },
  founder: { family: "Nanum Pen Script", scale: 1.15 },
  funny: { family: "Gochi Hand", scale: 1 },
  "gen-z": { family: "Gaegu", scale: 1.05 },
  haiku: { family: "Yuji Boku", scale: 0.82 },
  infomercial: { family: "Bangers", scale: 1.05 },
  legalese: { family: "Pinyon Script", scale: 1.1 },
  mad: { family: "Rock Salt", scale: 0.68 },
  needy: { family: "Indie Flower", scale: 0.95 },
  noir: { family: "Special Elite", scale: 0.82 },
  normal: { family: "Caveat", scale: 1.1 },
  "overly-enthusiastic": { family: "Pacifico", scale: 0.86 },
  "passive-aggressive": { family: "Satisfy", scale: 1 },
  pirate: { family: "Pirata One", scale: 1.1 },
  "sci-fi": { family: "Audiowide", scale: 0.74 },
  shakespearean: { family: "IM Fell English", scale: 0.95 },
  tired: { family: "Zeyada", scale: 1.2 },
  "valley-girl": { family: "Yellowtail", scale: 1.02 },
  victorian: { family: "Great Vibes", scale: 1.1 },
  villain: { family: "Jim Nightshade", scale: 1.12 },
  yoda: { family: "Mystery Quest", scale: 0.95 },
  zen: { family: "Liu Jian Mao Cao", scale: 1.15 },
};

export function handFor(slug: string): Hand {
  return HANDS[slug] ?? DEFAULT_HAND;
}

/** A Google Fonts stylesheet, optionally cut down to only the letters needed. */
export function fontsHref(families: string[], text?: string): string {
  const query = [...new Set(families)].map((family) => "family=" + family.replace(/ /g, "+"));
  if (text) query.push("text=" + encodeURIComponent([...new Set(text)].sort().join("")));
  return "https://fonts.googleapis.com/css2?" + query.join("&") + "&display=swap";
}
