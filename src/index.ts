import { CATEGORIES, findCategory, normalizeSlug, TOTAL_TEMPLATES, type Category } from "./categories";
import { canonicalOrigin } from "./config";
import { countSignature, signaturesServed } from "./counter";
import type { Env } from "./env";
import { CONTENT_TYPES, negotiateFormat, type Format } from "./negotiate";
import { renderHomepage } from "./home";
import { drawSignature, UndrawableError } from "./image";
import { openApiDocument } from "./openapi";
import { checkRateLimit, hourlyLimit, rateLimitHeaders, type RateLimitResult } from "./ratelimit";
import { buildSignature, toHtml, toJson, toText, type Signature } from "./signature";
import { escapeHtml } from "./sanitize";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Authorization, Content-Type",
  "Access-Control-Expose-Headers":
    "X-Signaas-Category, X-Signaas-Image, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After",
  "Access-Control-Max-Age": "86400",
};

function respond(
  body: string,
  init: { status?: number; format?: Format; cache?: string; headers?: Record<string, string> } = {},
): Response {
  const format = init.format ?? "json";
  return new Response(body, {
    status: init.status ?? 200,
    headers: {
      "Content-Type": CONTENT_TYPES[format],
      "Cache-Control": init.cache ?? "no-store",
      Vary: "Accept",
      "X-Content-Type-Options": "nosniff",
      ...CORS_HEADERS,
      ...init.headers,
    },
  });
}

function json(value: unknown, init: Parameters<typeof respond>[1] = {}): Response {
  return respond(JSON.stringify(value, null, 2), { ...init, format: "json" });
}

/** Renders an error in whichever format the caller asked for. */
function fail(
  status: number,
  error: string,
  message: string,
  format: Format,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
): Response {
  if (format === "text") {
    return respond(error + ": " + message + "\n", { status, format, headers });
  }
  if (format === "html") {
    const body =
      "<p><strong>" + escapeHtml(error) + "</strong></p>\n<p>" + escapeHtml(message) + "</p>";
    return respond(body, { status, format, headers });
  }
  return json({ error, message, ...extra }, { status, headers });
}

function serviceIndex(origin: string): unknown {
  return {
    name: "SignaaS",
    tagline: "Signature as a Service",
    endpoints: {
      signature: origin + "/:category/:name",
      image: origin + "/:category/:name.png",
      random: origin + "/random/:name",
      categories: origin + "/categories",
      openapi: origin + "/openapi.json",
      health: origin + "/health",
    },
    query_parameters: ["title", "company", "recipient", "format", "seed", "line", "ink"],
    formats: ["application/json", "text/plain", "text/html", "image/png"],
    categories: CATEGORIES.map((category) => category.slug),
    documentation: origin + "/",
  };
}

function categoryCatalogue(origin: string): unknown {
  return {
    count: CATEGORIES.length,
    categories: CATEGORIES.map((category) => ({
      slug: category.slug,
      name: category.name,
      description: category.description,
      aliases: category.aliases,
      templates: category.templates.length,
      url: origin + "/" + category.slug + "/:name",
    })),
  };
}

/** Looks up the tone and writes the sign-off, or explains why it cannot. */
function compose(
  slug: string,
  rawName: string,
  url: URL,
  format: Format,
  headers: Record<string, string>,
): { category: Category; signature: Signature } | Response {
  const category =
    normalizeSlug(slug) === "random"
      ? CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)]!
      : findCategory(slug);

  if (!category) {
    return fail(
      404,
      "unknown_category",
      "No such category: " + normalizeSlug(slug),
      format,
      { categories: CATEGORIES.map((entry) => entry.slug) },
      headers,
    );
  }

  const params = url.searchParams;
  const signature = buildSignature(
    category,
    {
      name: rawName,
      title: params.get("title") ?? "",
      company: params.get("company") ?? "",
      recipient: params.get("recipient") ?? params.get("to") ?? "",
    },
    params.get("seed") ?? undefined,
    params.get("line") ?? undefined,
    params.get("ink")?.trim().toLowerCase() === "black" ? "black" : "blue",
  );

  if (!signature.fields.name) {
    return fail(400, "invalid_name", "The :name segment must contain at least one usable character.", format, {}, headers);
  }
  return { category, signature };
}

function renderSignature(
  slug: string,
  rawName: string,
  url: URL,
  format: Format,
  headers: Record<string, string>,
): Response {
  const composed = compose(slug, rawName, url, format, headers);
  if (composed instanceof Response) return composed;
  const { category, signature } = composed;
  const params = url.searchParams;

  // A seeded request is deterministic, so it is safe to cache at the edge.
  const cache = params.get("seed") || params.get("line") ? "public, max-age=86400" : "no-store";
  const withCategory = {
    ...headers,
    "X-Signaas-Category": category.slug,
    "X-Signaas-Image": url.origin + signature.image,
  };

  if (format === "text") {
    return respond(toText(signature) + "\n", { format, cache, headers: withCategory });
  }
  if (format === "html") {
    return respond(toHtml(signature), { format, cache, headers: withCategory });
  }
  return respond(JSON.stringify(toJson(signature), null, 2), {
    format: "json",
    cache,
    headers: withCategory,
  });
}

/**
 * The sign-off as a PNG, for pasting into an email signature.
 *
 * Every open of every email asks for it again, often through a mail provider's
 * shared proxy, so a finished drawing is kept at the edge and only a new one
 * counts against the rate limit. None of them add to the signatures served.
 */
async function renderImage(
  slug: string,
  rawName: string,
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  format: Format,
): Promise<Response> {
  const url = new URL(request.url);
  const composed = compose(slug, rawName, url, format, {});
  if (composed instanceof Response) return composed;
  const { category, signature } = composed;

  const params = url.searchParams;
  let cache = "no-store";
  if (normalizeSlug(slug) !== "random") {
    if (params.get("line")) cache = "public, max-age=2592000";
    else if (params.get("seed")) cache = "public, max-age=86400";
  }
  const image = (body: BodyInit | null) =>
    new Response(body, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": cache,
        "X-Content-Type-Options": "nosniff",
        "X-Signaas-Category": category.slug,
        "X-Signaas-Image": url.origin + signature.image,
        ...CORS_HEADERS,
      },
    });

  // Keyed on the permanent address, so stray query parameters cannot force a redraw.
  const key = url.origin + signature.image;
  const store = typeof caches === "undefined" ? undefined : caches.default;
  const kept = await store?.match(key);
  if (kept) return image(kept.body);

  const limit = await checkRateLimit(request, env);
  if (!limit.allowed) return tooManyRequests(limit, format, rateLimitHeaders(limit));

  let png: Uint8Array;
  try {
    png = await drawSignature(signature);
  } catch (error) {
    if (error instanceof UndrawableError) {
      return fail(422, "undrawable_name", "No available font has every character in this signature.", format);
    }
    console.error("signaas: could not draw a signature", error);
    return fail(502, "drawing_failed", "The signature could not be drawn. Try again.", format);
  }
  if (store) {
    const copy = new Response(png, {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=2592000" },
    });
    ctx.waitUntil(store.put(key, copy));
  }
  return image(png);
}

/** Path segments, percent-decoded, with empty segments dropped. */
function segments(pathname: string): string[] {
  return pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
}

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const origin = url.origin;
  const canonical = canonicalOrigin(env.PUBLIC_ORIGIN);
  const format = negotiateFormat(request, url);
  const path = segments(url.pathname);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return fail(405, "method_not_allowed", "SignaaS is read-only. Use GET.", format, {}, {
      Allow: "GET, HEAD, OPTIONS",
    });
  }

  if (path.length === 0) {
    if (format === "html") {
      const page = renderHomepage({
        origin,
        canonical,
        served: await signaturesServed(env.DB),
        // Only advertise a limit that this deployment actually enforces.
        hourlyLimit: env.RATE_LIMIT_KV ? hourlyLimit(env) : null,
      });
      return respond(page, { format: "html", cache: "public, max-age=300" });
    }
    if (format === "text") {
      return respond(
        "SignaaS - Signature as a Service\nGET " + origin + "/:category/:name\nCategories: " +
          CATEGORIES.map((category) => category.slug).join(", ") + "\n",
        { format, cache: "public, max-age=300" },
      );
    }
    return json(serviceIndex(origin), { cache: "public, max-age=300" });
  }

  const [first, second] = path;

  if (path.length === 1) {
    switch (first) {
      case "health":
        return json({
          status: "ok",
          categories: CATEGORIES.length,
          tones: CATEGORIES.length,
          templates: TOTAL_TEMPLATES,
          served: await signaturesServed(env.DB),
        });
      case "categories":
        return json(categoryCatalogue(origin), { cache: "public, max-age=3600" });
      case "openapi.json":
        return json(openApiDocument(origin, canonical), { cache: "public, max-age=3600" });
      case "robots.txt":
        return respond("User-agent: *\nAllow: /\n", { format: "text", cache: "public, max-age=86400" });
      case "favicon.ico":
        return new Response(null, {
          status: 301,
          headers: { Location: "/favicon.svg", "Cache-Control": "public, max-age=86400", ...CORS_HEADERS },
        });
      default:
        break;
    }
  }

  if (path.length === 1 && (normalizeSlug(first!) === "random" || findCategory(first!))) {
    return fail(
      400,
      "missing_name",
      "Add a name: " + origin + "/" + first + "/Ada",
      format,
    );
  }

  if (path.length === 2 && /\.png$/i.test(second!)) {
    return renderImage(first!, second!.slice(0, -4), request, env, ctx, format);
  }

  if (path.length === 2) {
    const limit = await checkRateLimit(request, env);
    const headers = rateLimitHeaders(limit);
    if (!limit.allowed) return tooManyRequests(limit, format, headers);
    const response = renderSignature(first!, second!, url, format, headers);
    // Count it after the response is on its way; the tally never delays a signature.
    if (response.ok && request.method === "GET" && env.DB) ctx.waitUntil(countSignature(env.DB));
    return response;
  }

  return fail(404, "not_found", "Nothing here. Try " + origin + "/funny/Ada", format, {
    endpoints: [origin + "/:category/:name", origin + "/categories", origin + "/openapi.json"],
  });
}

function tooManyRequests(
  limit: RateLimitResult,
  format: Format,
  headers: Record<string, string>,
): Response {
  const retryAfter = Math.max(1, limit.reset - Math.floor(Date.now() / 1000));
  return fail(
    429,
    "rate_limited",
    "Free tier allows " + limit.limit + " requests per hour. Retry in " + retryAfter + "s, or use an API key.",
    format,
    { limit: limit.limit, reset: limit.reset },
    { ...headers, "Retry-After": String(retryAfter) },
  );
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const response = await handle(request, env, ctx);
      // HEAD must not carry a body, but should keep the headers of the GET.
      return request.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      console.error("signaas: unhandled error", error);
      return json(
        { error: "internal_error", message: "The signature machine jammed. Try again." },
        { status: 500 },
      );
    }
  },
} satisfies ExportedHandler<Env>;
