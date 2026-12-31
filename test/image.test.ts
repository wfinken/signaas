import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CATEGORIES, findCategory } from "../src/categories";
import { glyphLookup, wrap } from "../src/image";
import { buildSignature, findLine } from "../src/signature";
import fontUrl from "./fixtures/pirata-one-ascii.ttf?inline";
import { get, memoryD1, memoryKv } from "./helpers";

const FONT = Uint8Array.from(atob(fontUrl.split(",")[1]!), (char) => char.charCodeAt(0));
const pirate = findCategory("pirate")!;

/** Stands in for Google Fonts, always offering the one ASCII-only font. */
const fonts = vi.fn(async (input: unknown) =>
  String(input).includes("googleapis")
    ? new Response("src: url(https://fonts.gstatic.com/l/font?kit=x) format('truetype');")
    : new Response(FONT),
);

beforeEach(() => {
  fonts.mockClear();
  vi.stubGlobal("fetch", fonts);
});
afterEach(() => vi.unstubAllGlobals());

describe("signature images", () => {
  it("draws a sign-off as a PNG", async () => {
    const response = await get("/pirate/John.png?seed=7");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = new DataView(await response.arrayBuffer());
    expect(png.getUint32(0)).toBe(0x89504e47);
    expect(png.getUint32(16)).toBeGreaterThan(200); // width
    expect(png.getUint32(20)).toBeGreaterThan(60); // height
  });

  it("advertises a permanent image address with every signature", async () => {
    const words = await get("/pirates/Mary%20Read?seed=7");
    const address = words.headers.get("x-signaas-image")!;
    expect(address).toMatch(/^https:\/\/signaas\.cc\/pirate\/Mary%20Read\.png\?line=\w+$/);
    expect(words.headers.get("access-control-expose-headers")).toContain("X-Signaas-Image");

    const image = await get(address.replace("https://signaas.cc", ""));
    expect(image.status).toBe(200);
    expect(image.headers.get("cache-control")).toContain("max-age=2592000");
    expect(image.headers.get("x-signaas-image")).toBe(address);
  });

  it("keeps an image on the same words after a tone gains lines", () => {
    for (const template of pirate.templates) {
      const before = { ...pirate, templates: [template] };
      const id = new URL(buildSignature(before, { name: "Ada" }).image, "https://x").searchParams.get("line")!;
      const grown = { ...pirate, templates: [{ message: "A new line," }, ...pirate.templates] };
      expect(findLine(grown, id)).toBe(template);
    }
  });

  it("gives every line in a tone its own id", () => {
    for (const category of CATEGORIES) {
      const images = category.templates.map(
        (template) => buildSignature({ ...category, templates: [template] }, { name: "Ada" }).image,
      );
      expect(new Set(images).size).toBe(images.length);
    }
  });

  it("still draws something when its line has been removed", async () => {
    expect((await get("/pirate/John.png?line=gone")).status).toBe(200);
  });

  it("says so rather than dropping letters no font has", async () => {
    const response = await get("/pirate/Jos%C3%A9.png?seed=7");
    expect(response.status).toBe(422);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("draws emoji with the emoji font, without asking for variation selectors", async () => {
    await get("/pirate/Sun%20%E2%98%80%EF%B8%8F.png?seed=7");
    const asked = fonts.mock.calls.map(([url]) => String(url)).filter((url) => url.includes("Noto+Emoji"));
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("text=" + encodeURIComponent("☀") + "&");
  });

  it("draws in black when asked, and keeps the ink in the permanent address", async () => {
    const blue = await get("/pirate/John.png?seed=7");
    const black = await get("/pirate/John.png?seed=7&ink=black");
    expect(blue.headers.get("x-signaas-image")).not.toContain("ink");
    expect(black.headers.get("x-signaas-image")).toMatch(/&ink=black$/);
    expect(new Uint8Array(await black.arrayBuffer())).not.toEqual(new Uint8Array(await blue.arrayBuffer()));
    // Anything else is the usual blue, so it cannot reach the drawing or split the cache.
    const odd = await get('/pirate/John.png?seed=7&ink=%22/%3E');
    expect(odd.headers.get("x-signaas-image")).toBe(blue.headers.get("x-signaas-image"));
  });

  it("skips a fallback font that has none of the letters", async () => {
    // The tone's own font has nothing to offer, and one of the two fallbacks does.
    const sheet = (...kits: string[]) =>
      new Response(kits.map((k) => `url(https://fonts.gstatic.com/l/font?kit=${k}) format('truetype');`).join("\n"));
    fonts
      .mockResolvedValueOnce(sheet("own"))
      .mockResolvedValueOnce(new Response("", { status: 400 }))
      .mockResolvedValueOnce(sheet("empty", "useful"))
      .mockResolvedValueOnce(new Response("", { status: 400 }));
    expect((await get("/pirate/John.png?seed=7")).status).toBe(200);
  });

  it("does not cache a failure to reach the fonts", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    fonts.mockResolvedValueOnce(new Response("", { status: 503 }));
    const response = await get("/pirate/John.png?seed=7");
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("keeps the usual errors", async () => {
    expect((await get("/nope/John.png")).status).toBe(404);
    expect((await get("/pirate/.png")).status).toBe(400);
  });

  it("never caches a random tone", async () => {
    const response = await get("/random/John.png?seed=7");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("serves a kept drawing without redrawing, counting or limiting it", async () => {
    const kept = new Map<string, Response>();
    vi.stubGlobal("caches", {
      default: {
        match: async (key: string) => kept.get(key)?.clone(),
        put: async (key: string, value: Response) => void kept.set(key, value),
      },
    });
    const d1 = memoryD1();
    const env = { RATE_LIMIT: "1", RATE_LIMIT_KV: memoryKv().kv, DB: d1.db };
    expect((await get("/pirate/John.png?seed=7", {}, env)).status).toBe(200);
    const drawn = fonts.mock.calls.length;
    expect((await get("/pirate/John.png?seed=7&junk=1", {}, env)).status).toBe(200);
    expect(fonts.mock.calls.length).toBe(drawn);
    expect((await get("/pirate/Someone.png?seed=7", {}, env)).status).toBe(429);
    expect(d1.served()).toBe(0);
  });
});

describe("drawing helpers", () => {
  it("wraps between words, and splits only a word too long for a line", () => {
    expect(wrap("one two three", 7)).toEqual(["one two", "three"]);
    expect(wrap("abcdefghij kl", 4)).toEqual(["abcd", "efgh", "ij", "kl"]);
  });

  it("knows which characters a font has", () => {
    const has = glyphLookup(FONT);
    expect(has("J".codePointAt(0)!)).toBe(true);
    expect(has("é".codePointAt(0)!)).toBe(false);
    expect(has("😀".codePointAt(0)!)).toBe(false);
  });
});
