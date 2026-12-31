import { CATEGORIES, TOTAL_TEMPLATES, type Category } from "../categories";
import { REPOSITORY_URL } from "../config";
import { escapeHtml } from "../sanitize";
import { buildSignature, toHtml, toJson, toText } from "../signature";
import { fontsHref, handFor } from "./hands";
import { SCRIPT } from "./script";
import { CSS } from "./styles";

export interface HomepageOptions {
  /** The origin this request came in on, used in copyable examples. */
  origin: string;
  /** The public home of the service, used in metadata. */
  canonical: string;
  /** Signatures served so far, or null when nothing is counting. */
  served?: number | null;
  /** Free requests per hour, or null when no limit is being enforced. */
  hourlyLimit?: number | null;
}

const DESCRIPTION =
  `A free API that signs off your emails in ${CATEGORIES.length} tones, from Business to Existential Dread. ` +
  "One GET request, answered as JSON, plain text, HTML or an image.";

/** Safe to embed inside a <script> tag: no closing tag can escape the string. */
function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function tone(slug: string): Category {
  return CATEGORIES.find((category) => category.slug === slug) ?? CATEGORIES[0]!;
}

/** The letter as it first arrives. Seeded, so the page is the same every time. */
const OPENING = { category: tone("passive-aggressive"), seed: "letter", name: "Ada" };

/** Inline style that puts an element in a tone's own lettering. */
function handStyle(slug: string): string {
  const hand = handFor(slug);
  return `--hand:'${hand.family}';--scale:${hand.scale}`;
}

function toneList(): string {
  return CATEGORIES.map((category) => {
    const aliases = category.aliases.map((alias) => `<code>${escapeHtml(alias)}</code>`).join(", ");
    return `
      <li>
        <button type="button" value="${category.slug}" aria-pressed="${category === OPENING.category}">
          <span class="hand" style="${handStyle(category.slug)}">${escapeHtml(category.name)}</span>
        </button>
        <p>${escapeHtml(category.description)}</p>
        <p class="slugs"><code>/${category.slug}</code>${aliases ? ` or ${aliases}` : ""}</p>
      </li>`;
  }).join("");
}

/**
 * The pirate file, as it sits in the repository, rebuilt from the corpus so the
 * sample on the page can never drift from the real format.
 */
function sampleFile(): string {
  const category = tone("pirate");
  const signers = new Set(category.templates.map((template) => template.signer ?? "{name}"));
  const shared = signers.size === 1 ? [...signers][0]! : "{name}";
  const header = [category.name, `description: ${category.description}`];
  if (category.aliases.length) header.push(`aliases: ${category.aliases.join(", ")}`);
  if (shared !== "{name}") header.push(`signer: ${shared}`);
  const lines = category.templates.slice(0, 4).map((template) => {
    const signer = template.signer ?? "{name}";
    return signer === shared ? template.message : `${template.message} | ${signer}`;
  });
  return escapeHtml([...header, "", ...lines].join("\n"));
}

/** Real calls with real answers: seeded, so running one returns what is printed. */
function examples(origin: string): string {
  const business = buildSignature(tone("business"), { name: "John", title: "VP of Sales" }, "7");
  const pirate = buildSignature(tone("pirate"), { name: "Blackbeard" }, "7");
  const haiku = buildSignature(tone("haiku"), { name: "Ada" }, "7");
  const calls: [string, string][] = [
    [`curl '${origin}/haiku/Ada?seed=7'`, JSON.stringify(toJson(haiku), null, 2)],
    [`curl -H 'Accept: text/plain' '${origin}/pirate/Blackbeard?seed=7'`, toText(pirate)],
    [`curl -H 'Accept: text/html' '${origin}/business/John?title=VP%20of%20Sales&seed=7'`, toHtml(business)],
  ];
  return calls
    .map(([call, answer]) => `<pre><b>${escapeHtml(call)}</b>${escapeHtml(answer)}</pre>`)
    .join("\n");
}

function definitions(rows: [string, string][]): string {
  return `<dl class="defs">${rows
    .map(([term, detail]) => `<div><dt>${term}</dt><dd>${detail}</dd></div>`)
    .join("")}</dl>`;
}

function stamp(served: number | null): string {
  const face =
    served === null
      ? `<span><b>${TOTAL_TEMPLATES}</b> ways to say goodbye</span>`
      : `<span><b id="served">${served.toLocaleString("en-US")}</b> signatures served</span>`;
  return `<div class="stamp">
          <div class="stamp-face">
            <svg viewBox="0 0 40 50" aria-hidden="true"><path d="M20 49 5 22 11 2h18l6 20z" fill="#fff"/><path d="M20 47V26" stroke="#ee3f2c" stroke-width="2"/><circle cx="20" cy="23" r="3.6" fill="#ee3f2c"/></svg>
            ${face}
          </div>
          <svg class="postmark" viewBox="0 0 132 70" aria-hidden="true"><circle cx="97" cy="35" r="32"/><circle cx="97" cy="35" r="24"/><path d="M0 14q8-6 16 0t16 0 16 0 16 0M0 28q8-6 16 0t16 0 16 0 14 0M0 42q8-6 16 0t16 0 16 0 14 0M0 56q8-6 16 0t16 0 16 0 16 0"/></svg>
        </div>`;
}

/** Drawn with its nib at the origin, so moving it means moving to the ink. */
const PEN = `<svg class="pen" id="pen" aria-hidden="true">
        <defs>
          <linearGradient id="barrel"><stop offset="0" stop-color="#2f3fd6"/><stop offset=".3" stop-color="#1d2bb8"/><stop offset="1" stop-color="#101a78"/></linearGradient>
          <linearGradient id="gold"><stop offset="0" stop-color="#ffe2a6"/><stop offset=".5" stop-color="#e3ad4f"/><stop offset="1" stop-color="#a87422"/></linearGradient>
        </defs>
        <path d="M10 14 352 228l-13 21L2 22z" fill="#131a5e" opacity=".1"/>
        <g transform="rotate(-58)">
          <path d="M0 0c-3 14-11 24-11 40l3 18H8l3-18C11 24 3 14 0 0z" fill="url(#gold)"/>
          <path d="M0 3v31" stroke="#6b4710" stroke-width="1.2"/><circle cy="36" r="2.6" fill="#6b4710"/>
          <path d="M-9 56H9l4 46h-26z" fill="#101a78"/>
          <path d="M-14 102h28v7h-28z" fill="url(#gold)"/>
          <path d="M-14 109h28l3 120-3 200q-1 14-14 14t-14-14l-3-200z" fill="url(#barrel)"/>
          <path d="M-9 116h4l-1 300h-3z" fill="#fff" opacity=".28"/>
          <path d="M-17 226h34v5h-34zM-17 236h34v14h-34z" fill="url(#gold)"/>
        </g>
      </svg>`;

function limitText(hourlyLimit: number | null): string {
  if (hourlyLimit === null) {
    return "<p>No key, no signup, and no rate limit at the moment. Please be reasonable with it.</p>";
  }
  return `<p>No key or signup. Each IP address gets ${hourlyLimit} requests an hour. Every reply says how many are
          left in <code>X-RateLimit-Remaining</code>, and going over returns a <code>429</code> with
          <code>Retry-After</code>. An API key sent as <code>Authorization: Bearer</code> skips the limit.</p>`;
}

export function renderHomepage(options: HomepageOptions): string {
  const { canonical, served = null, hourlyLimit = null } = options;
  const origin = options.origin;
  const site = escapeHtml(canonical);
  const { category, seed, name } = OPENING;
  const opening = buildSignature(category, { name }, seed);
  const names = CATEGORIES.map((entry) => entry.name).join("");
  const boot = {
    tone: category.slug,
    seed,
    signature: { message: opening.message, signer: opening.signer, role: "", image: opening.image },
    tones: CATEGORIES.map(({ slug }) => {
      const hand = handFor(slug);
      return { slug, family: hand.family, scale: hand.scale, font: fontsHref([hand.family]) };
    }),
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Signaas: Signature as a Service</title>
<meta name="description" content="${DESCRIPTION}"/>
<meta name="theme-color" content="#f9c3cf" media="(prefers-color-scheme: light)"/>
<meta name="theme-color" content="#131a5e" media="(prefers-color-scheme: dark)"/>
<meta property="og:title" content="Signaas: Signature as a Service"/>
<meta property="og:description" content="${DESCRIPTION}"/>
<meta property="og:type" content="website"/>
<meta property="og:url" content="${site}/"/>
<meta property="og:image" content="${site}/og.png"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="A handwritten sign-off on white paper, with a fountain pen resting beside the name."/>
<meta name="twitter:card" content="summary_large_image"/>
<link rel="canonical" href="${site}/"/>
<link rel="icon" href="/favicon.svg" type="image/svg+xml"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Besley:wght@400..700&amp;family=Courier+Prime:wght@400;700&amp;display=swap"/>
<link rel="stylesheet" id="hand-${category.slug}" href="${escapeHtml(fontsHref([handFor(category.slug).family]))}"/>
<style>${CSS}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="lip">
  <div class="wrap">
    <a class="brand" href="/">Signaas</a>
    <nav aria-label="Main">
      <a href="#tones">Tones</a>
      <a href="#api">API</a>
      <a href="#contribute">Add a line</a>
      <a href="${REPOSITORY_URL}">GitHub</a>
    </nav>
  </div>
</header>

<main id="main">
  <section class="desk">
    <div class="wrap">
      <div class="say">
        <h1>Sign off in the right tone.</h1>
        <p>Signature as a Service is a free API that ends your emails for you, in ${CATEGORIES.length} tones and ${TOTAL_TEMPLATES} sign-offs.</p>
      </div>

      <div class="letter" id="letter">
        <div class="tail"><span class="stamp-space" aria-hidden="true"></span>so that covers everything from my side. The numbers are final, the deck is attached, and there is no need for anybody to reply all.</div>
        ${stamp(served)}
        <div class="ending" aria-live="polite">
          <p class="hand" id="message" style="${handStyle(category.slug)}">${escapeHtml(opening.message)}</p>
          <p class="hand" id="signer" style="${handStyle(category.slug)}">${escapeHtml(opening.signer)}</p>
          <p id="role"></p>
        </div>
        ${PEN}
      </div>

      <form id="form" autocomplete="off">
        <label>Tone
          <select id="tone">${CATEGORIES.map(
            (entry) =>
              `<option value="${entry.slug}"${entry === category ? " selected" : ""}>${escapeHtml(entry.name)}</option>`,
          ).join("")}</select>
        </label>
        <label>Name <input id="name" value="${name}" maxlength="64" spellcheck="false"/></label>
        <div class="pair">
          <label>Title <input id="title" placeholder="Optional" maxlength="64"/></label>
          <label>Company <input id="company" placeholder="Optional" maxlength="64"/></label>
        </div>
        <div class="acts">
          <button class="btn main" type="submit">Write another</button>
          <button class="btn" type="button" id="surprise">Surprise me</button>
        </div>
        <div class="take">
          <fieldset>
            <legend>Ink</legend>
            <label><input type="radio" name="ink" value="blue" checked/> Blue</label>
            <label><input type="radio" name="ink" value="black"/> Black</label>
          </fieldset>
          <button class="btn main" type="button" id="copy">Copy for email</button>
          <p>Pastes the handwriting as a picture. It stays readable in dark mode.</p>
        </div>
      </form>
    </div>
  </section>

  <section class="wire" aria-label="The same sign-off from the API">
    <div class="wrap">
      <div>
        <h2>The same letter, as code</h2>
        <div class="kinds" role="group" aria-label="Reply format">
          <button type="button" value="json" aria-pressed="true">JSON</button>
          <button type="button" value="text" aria-pressed="false">Text</button>
          <button type="button" value="html" aria-pressed="false">HTML</button>
          <button type="button" value="image" aria-pressed="false">Image</button>
        </div>
        <label class="keep"><input type="checkbox" id="keep"/> Always return this line</label>
      </div>
      <div>
        <div class="call"><code id="call">${escapeHtml(`curl '${origin}/${category.slug}/${name}'`)}</code><button type="button" id="copy-call">Copy</button></div>
        <pre class="reply" id="reply">${escapeHtml(JSON.stringify(toJson(opening), null, 2))}</pre>
        <p id="status" role="status"></p>
      </div>
    </div>
  </section>

  <section class="band sheet" id="tones">
    <div class="wrap">
      <h2>${CATEGORIES.length} tones, each in its own hand</h2>
      <p class="lead">Pick one and the letter gets rewritten. Copy for email takes the lettering with it, as a picture.</p>
      <link rel="stylesheet" href="${escapeHtml(fontsHref(CATEGORIES.map((entry) => handFor(entry.slug).family), names))}"/>
      <ul class="tones">${toneList()}
      </ul>
    </div>
  </section>

  <section class="band" id="api">
    <div class="wrap two">
      <div class="aside">
        <h2>One GET request</h2>
        <p>The path picks the tone and the name. The <code>Accept</code> header picks the format, and JSON is the default.</p>
        ${limitText(hourlyLimit)}
        <p>CORS is open, so you can call it straight from a browser.</p>
        <p><a href="/openapi.json">OpenAPI description</a></p>
        <div class="examples">
          <h3>Try these</h3>
          ${examples(origin)}
        </div>
      </div>
      <div>
        <h3>Endpoints</h3>
        ${definitions([
          ["/:tone/:name", "A sign-off in that tone"],
          ["/:tone/:name.png", "The same, drawn in the tone's lettering. Every reply gives its permanent address in <code>X-Signaas-Image</code>"],
          ["/random/:name", "A sign-off in any tone. The one it picked is in <code>X-Signaas-Category</code>"],
          ["/categories", "Every tone, with its aliases and how many sign-offs it has"],
          ["/health", "Whether the service is up, and the running totals"],
        ])}
        <h3>Options</h3>
        ${definitions([
          ["?title=", "A job title, added after the name"],
          ["?company=", "A company, added after the title"],
          ["?format=", "<code>json</code>, <code>text</code> or <code>html</code>. Overrides <code>Accept</code>"],
          ["?seed=", "Any text. The same seed always returns the same line"],
          ["?ink=", "For images, <code>blue</code> or <code>black</code>. Both read well in dark mode"],
          ["?recipient=", "Who the email is to. No line uses it yet, but new ones can, with <code>{recipient}</code>"],
        ])}
      </div>
    </div>
  </section>

  <section class="band sheet" id="contribute">
    <div class="wrap two">
      <div class="aside">
        <h2>Got a better goodbye? Add it.</h2>
        <p>Every tone is a plain text file. The file name becomes the URL, the first line is the name, and each line under the gap is one sign-off.</p>
        <p>You can edit one in your browser on GitHub and open a pull request. The checks will tell you if anything needs fixing.</p>
        <p><a class="btn main" href="${REPOSITORY_URL}/tree/main/categories">Open the tone files</a></p>
        <p><a href="${REPOSITORY_URL}/blob/main/CONTRIBUTING.md">Read the contributing guide</a></p>
      </div>
      <div class="file">
        <p>categories/pirate.txt</p>
        <pre>${sampleFile()}
<mark>Your line goes here,</mark></pre>
      </div>
    </div>
  </section>
</main>

<footer>
  <div class="wrap">
    <span>Yours sincerely, Signaas</span>
    <a href="${REPOSITORY_URL}">Source on GitHub</a>
    <a href="${REPOSITORY_URL}/blob/main/LICENSE">MIT license</a>
    <a href="https://williamfinken.com">Made by William Finken</a>
  </div>
</footer>

<script>${SCRIPT.replace("BOOT", () => jsonForScript(boot))}</script>
</body>
</html>`;
}
