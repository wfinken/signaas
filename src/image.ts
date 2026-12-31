/**
 * Draws a sign-off in its tone's own lettering, as a PNG.
 *
 * Mail clients drop web fonts, so a picture is the only way the lettering on the
 * homepage reaches the person reading the email. The font comes from Google
 * Fonts cut down to just the letters in use, which keeps it to a few kilobytes.
 */
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import { fontsHref, handFor } from "./home/hands";
import { escapeHtml } from "./sanitize";
import type { Ink, Signature } from "./signature";

/**
 * A picture cannot change colour in dark mode, and its background is clear, so
 * each ink has to work on both. The blue is light enough to. The black has a
 * thin white edge, which vanishes on a white page and outlines it on a dark one.
 */
const INKS: Record<Ink, string> = {
  blue: 'fill="#4f6bed"',
  black: 'fill="#1a1a1a" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"',
};
/** Drawn at twice the size it is shown at, so it stays sharp. */
const FONT_SIZE = 52;
const LINE_HEIGHT = 1.35;
/** Characters per line, which comes to about 360px as displayed. */
const LINE_LENGTH = 34;
const MARGIN = 200;
const PADDING = 4;
/** These fill in for letters a tone's own font lacks, such as é in some hands, and draw emoji in ink. */
const FALLBACK_FAMILIES = ["Noto Sans", "Noto Sans SC", "Noto Sans KR", "Noto Emoji"];

/** The text has a character that no available font can draw. */
export class UndrawableError extends Error {}

let engine: Promise<void> | undefined;

/** Breaks text into lines, splitting a word only when it cannot fit on one. */
export function wrap(text: string, length = LINE_LENGTH): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    let rest = [...word];
    if (line && [...line].length + 1 + rest.length <= length) {
      line += " " + word;
      continue;
    }
    if (line) lines.push(line);
    while (rest.length > length) {
      lines.push(rest.slice(0, length).join(""));
      rest = rest.slice(length);
    }
    line = rest.join("");
  }
  if (line) lines.push(line);
  return lines;
}

/** Tells whether a TrueType font has a glyph for a character. */
export function glyphLookup(font: Uint8Array): (codePoint: number) => boolean {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const lookups: ((codePoint: number) => boolean)[] = [];
  let cmap = 0;
  for (let i = 0; i < view.getUint16(4); i++) {
    const record = 12 + i * 16;
    if (view.getUint32(record) === 0x636d6170 /* "cmap" */) cmap = view.getUint32(record + 8);
  }
  if (!cmap) return () => false;

  for (let i = 0; i < view.getUint16(cmap + 2); i++) {
    const table = cmap + view.getUint32(cmap + 4 + i * 8 + 4);
    const format = view.getUint16(table);
    if (format === 4) {
      const size = view.getUint16(table + 6); // twice the number of segments
      lookups.push((codePoint) => {
        for (let at = table + 14; at < table + 14 + size; at += 2) {
          if (codePoint > view.getUint16(at)) continue;
          const start = view.getUint16(at + size + 2);
          if (codePoint < start) return false;
          const delta = view.getUint16(at + size * 2 + 2);
          const offsetAt = at + size * 3 + 2;
          const offset = view.getUint16(offsetAt);
          if (offset === 0) return ((codePoint + delta) & 0xffff) !== 0;
          return view.getUint16(offsetAt + offset + (codePoint - start) * 2) !== 0;
        }
        return false;
      });
    } else if (format === 12) {
      const groups = view.getUint32(table + 12);
      lookups.push((codePoint) => {
        for (let g = 0; g < groups; g++) {
          const at = table + 16 + g * 12;
          const start = view.getUint32(at);
          if (codePoint >= start && codePoint <= view.getUint32(at + 4)) {
            return view.getUint32(at + 8) + codePoint - start !== 0;
          }
        }
        return false;
      });
    }
  }
  return (codePoint) => lookups.some((has) => has(codePoint));
}

/** Google Fonts answers 400, given here as null, for a font with none of the letters. */
async function download(url: string): Promise<Response | null> {
  const response = await fetch(url, { cf: { cacheEverything: true, cacheTtl: 86400 } });
  if (response.status === 400) return null;
  if (!response.ok) throw new Error("font request failed with " + response.status);
  return response;
}

/** Without a browser's User-Agent, Google Fonts answers with plain TrueType. */
async function loadFonts(families: string[], text: string): Promise<Uint8Array[]> {
  const sheet = await download(fontsHref(families, text));
  if (!sheet) return [];
  const css = await sheet.text();
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\) format\('truetype'\)/g)];
  if (!urls.length) throw new Error("no TrueType font offered for " + families.join(", "));
  const fonts = await Promise.all(
    urls.map(async (match) => {
      const file = await download(match[1]!);
      return file && new Uint8Array(await file.arrayBuffer());
    }),
  );
  return fonts.filter((font) => font !== null);
}

function missingFrom(fonts: Uint8Array[], text: string): string {
  const lookups = fonts.map(glyphLookup);
  return [...new Set(text)]
    .filter((char) => char !== " " && !lookups.some((has) => has(char.codePointAt(0)!)))
    .join("");
}

export async function drawSignature(signature: Signature): Promise<Uint8Array> {
  const { category, message, signer } = signature;
  const hand = handFor(category);
  const verses = category === "haiku" ? message.split(" / ") : [message];
  // Variation selectors only ask for a colour emoji, and no font has a glyph for them.
  const lines = [...verses, signer].flatMap((line) => wrap(line.replace(/[\ufe0e\ufe0f]/g, "")));
  const text = lines.join(" ");

  const fonts = await loadFonts([hand.family], text);
  const missing = missingFrom(fonts, text);
  if (missing) {
    fonts.push(...(await loadFonts(FALLBACK_FAMILIES, missing)));
    if (missingFrom(fonts, text)) throw new UndrawableError();
  }

  engine ??= initWasm(wasm).catch((error: unknown) => {
    engine = undefined;
    throw error;
  });
  await engine;

  const size = FONT_SIZE * hand.scale;
  const step = FONT_SIZE * LINE_HEIGHT;
  const rows = lines.map(
    (line, index) => `<text x="${MARGIN}" y="${MARGIN + index * step}">${escapeHtml(line)}</text>`,
  );
  // Far larger than needed; the drawing is cropped to the ink before rendering.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="${MARGIN * 2 + lines.length * step}">` +
    `<g font-family="${hand.family}" font-size="${size}" ${INKS[signature.ink]}>${rows.join("")}</g></svg>`;

  const drawing = new Resvg(svg, { font: { fontBuffers: fonts, defaultFontFamily: hand.family } });
  try {
    const box = drawing.getBBox();
    if (!box) throw new UndrawableError();
    box.x -= PADDING;
    box.y -= PADDING;
    box.width += PADDING * 2;
    box.height += PADDING * 2;
    drawing.cropByBBox(box);
    const image = drawing.render();
    try {
      return image.asPng();
    } finally {
      image.free();
    }
  } finally {
    drawing.free();
  }
}
