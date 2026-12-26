export type AiTargetStack =
  | "universal"
  | "typescript"
  | "python"
  | "nodejs"
  | "curl"
  | "agent-tools";

export interface PromptConfig {
  baseUrl: string;
  envVar: string;
  stack: AiTargetStack;
}

export interface FocusedPromptItem {
  id: string;
  title: string;
  tag: string;
  whenToUse: string;
  build: (cfg: PromptConfig) => string;
}

export const STACK_OPTIONS: { id: AiTargetStack; label: string; hint: string }[] = [
  { id: "universal", label: "Universal AI", hint: "Works in ChatGPT, Claude, Gemini, Cursor & any agent" },
  { id: "typescript", label: "TypeScript / Next.js", hint: "Typed fetch wrapper + server-side env safety" },
  { id: "python", label: "Python", hint: "requests / httpx client with type hints" },
  { id: "nodejs", label: "Node.js", hint: "Modern Node 20+ native fetch helper" },
  { id: "curl", label: "cURL / Shell", hint: "Copy-ready terminal commands" },
  { id: "agent-tools", label: "Agent Tool Schema", hint: "JSON Schema for OpenAI, Claude, Gemini & MCP" },
];

function sanitizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  return trimmed || "https://xurl.eu.cc";
}

function sanitizeEnvVar(raw: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_]/g, "");
  return cleaned || "XURL_API_KEY";
}

function stackInstruction(stack: AiTargetStack, envVar: string): string {
  switch (stack) {
    case "typescript":
      return `Write strict TypeScript using native fetch. Read the API key from process.env.${envVar} on the server only.`;
    case "python":
      return `Write clean Python 3.10+ using requests. Read the API key from os.environ["${envVar}"].`;
    case "nodejs":
      return `Write Node.js 20+ code using native fetch and async/await. Read the API key from process.env.${envVar}.`;
    case "curl":
      return `Give simple, copy-ready curl commands using "$${envVar}".`;
    case "agent-tools":
      return `Return clean JSON tool definitions ready for OpenAI, Claude, Gemini, or MCP. Never include real secret keys.`;
    default:
      return `Match the language and style of my project. Read the API key from the env var ${envVar}. Never hardcode keys.`;
  }
}

export function buildMasterPrompt(rawCfg: PromptConfig): string {
  const baseUrl = sanitizeBaseUrl(rawCfg.baseUrl);
  const envVar = sanitizeEnvVar(rawCfg.envVar);
  const target = STACK_OPTIONS.find((s) => s.id === rawCfg.stack)?.label || "Universal AI";

  return `GOAL
Connect my project to the XURL URL Shortener API (${target}).

SETUP
- Base URL: ${baseUrl}
- Auth Header (for /api/v1/*): Authorization: Bearer <${envVar}>
- Content-Type: application/json
- Style: ${stackInstruction(rawCfg.stack, envVar)}

IMPORTANT RULES
1. Only use the 5 endpoints listed below. Do NOT invent new routes.
2. On POST /api/v1/links, the URL field name is "url" (NOT "originalUrl").
3. There is NO GET /api/v1/links/{id} route.
4. Never hardcode, print, or commit ${envVar}.
5. Retry only on 429 and 5xx errors (wait 1s, 2s, 4s; max 3 tries). Do NOT retry 400, 401, 403, 404, or 409.

ENDPOINTS

1) Create a short link
   POST ${baseUrl}/api/v1/links
   Body:
   {
     "url": "https://example.com/long-link",  // required (http/https only)
     "customSlug": "my-link",                 // optional
     "title": "My Link",                      // optional label
     "expiresIn": "7d"                        // optional: "30s", "2m", "1h", "7d", or permanent: true
   }
   Success (201):
   { "id": "my-link", "shortUrl": "${baseUrl}/my-link", "url": "https://...", "createdAt": 1735128000000, "expiresAt": null }

2) List your links (newest first)
   GET ${baseUrl}/api/v1/links?limit=20&cursor=<number>
   - limit: 1 to 100 (default 20)
   - cursor: optional nextCursor from the previous page
   Success (200):
   { "data": [{ "id", "shortUrl", "url", "title", "clicks", "createdAt", "expiresAt", "status" }], "pagination": { "limit", "nextCursor", "hasMore" } }

3) Delete a link (clears cache immediately)
   DELETE ${baseUrl}/api/v1/links/{id}
   Success (200):
   { "success": true, "id": "my-link" }

4) Get 30-day click analytics
   GET ${baseUrl}/api/v1/links/{id}/analytics
   Success (200):
   { "id": "my-link", "clicks": 128, "countries": ["IN", "US"], "timeline": [{ "date": "2026-12-25", "clicks": 86, "uniqueVisitors": 64 }] }

5) Check if a custom alias is free (public, no API key needed)
   GET ${baseUrl}/api/check-slug?slug=my-link
   Success (200):
   { "available": true }

OTHER EXPIRY OPTIONS (use only one)
- permanent: true
- expiresIn: seconds or "30s" / "2m" / "1h" / "7d" / "1y"
- expiresAt: future Unix timestamp or ISO date string
- ttlSeconds / ttlMinutes / ttlHours / ttlDays / ttlMs

ERRORS (all return { "error": "message" })
- 400: Bad URL or invalid expiry
- 401: Missing or wrong API key
- 403: Plan limit reached or not your link
- 404: Slug not found
- 409: Custom alias already taken
- 429: Too many requests (wait and retry)
- 500: Server issue (safe to retry)

DONE CHECK
- Uses ${envVar} from environment variables only.
- Checks that URL starts with http:// or https:// before sending.
- Uses "url" (not "originalUrl") to create links.
- Shows clear error messages from the API's "error" field.
- Includes one simple working example for create, list, analytics, check-slug, and delete.`;
}

export const AGENT_TOOLS_JSON = (rawCfg: PromptConfig): string => {
  const baseUrl = sanitizeBaseUrl(rawCfg.baseUrl);
  const envVar = sanitizeEnvVar(rawCfg.envVar);
  return JSON.stringify(
    {
      name: "xurl_api_v1",
      baseUrl,
      auth: { type: "bearer", envVar },
      tools: [
        {
          name: "xurl_create_link",
          description: "Shorten a long http/https URL using XURL. Always pass the link in 'url' (not 'originalUrl').",
          method: "POST",
          path: "/api/v1/links",
          parameters: {
            type: "object",
            required: ["url"],
            properties: {
              url: { type: "string", description: "Full http/https destination URL" },
              customSlug: { type: "string", description: "Optional custom alias (letters, numbers, hyphens)" },
              title: { type: "string", description: "Optional friendly label" },
              expiresIn: { type: "string", description: "Optional duration like '30s', '2m', '1h', '7d'" },
              permanent: { type: "boolean", description: "Set true so the link never expires" },
            },
          },
        },
        {
          name: "xurl_list_links",
          description: "List your short links, newest first, with page cursor support.",
          method: "GET",
          path: "/api/v1/links",
          parameters: {
            type: "object",
            properties: {
              limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
              cursor: { type: "number", description: "nextCursor from the last response" },
            },
          },
        },
        {
          name: "xurl_delete_link",
          description: "Delete one of your short links and clear its cache.",
          method: "DELETE",
          path: "/api/v1/links/{id}",
          parameters: {
            type: "object",
            required: ["id"],
            properties: {
              id: { type: "string", description: "Short link slug to delete" },
            },
          },
        },
        {
          name: "xurl_get_link_analytics",
          description: "Get 30-day click totals, top countries, and daily stats for a link.",
          method: "GET",
          path: "/api/v1/links/{id}/analytics",
          parameters: {
            type: "object",
            required: ["id"],
            properties: {
              id: { type: "string", description: "Short link slug" },
            },
          },
        },
        {
          name: "xurl_check_slug",
          description: "Check if a custom alias is free. No API key needed.",
          method: "GET",
          path: "/api/check-slug",
          parameters: {
            type: "object",
            required: ["slug"],
            properties: {
              slug: { type: "string", description: "Alias to check" },
            },
          },
        },
      ],
    },
    null,
    2
  );
};

export const FOCUSED_PROMPTS: FocusedPromptItem[] = [
  {
    id: "prompt-create-link",
    title: "Create a short link",
    tag: "POST /api/v1/links",
    whenToUse: "Build a simple function to shorten any URL with optional custom alias and title.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Write a createShortLink function that calls POST ${base}/api/v1/links.

REQUIREMENTS
- Header: Authorization: Bearer <${env}>
- Header: Content-Type: application/json
- Body: { url, customSlug?, title?, expiresIn? }
- IMPORTANT: use "url", NOT "originalUrl".
- Return { id, shortUrl, url, createdAt, expiresAt } on 201.
- Handle errors clearly: 400 bad URL, 401 bad key, 403 limit hit, 409 alias taken, 429 slow down.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-smart-expiry",
    title: "Add smart expiry / TTL",
    tag: "Expiry formats",
    whenToUse: "Let links expire after 1h or 7d, on a specific date, or never expire.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Add expiry support to my POST ${base}/api/v1/links call (using ${env}).

REQUIREMENTS
- Allow ONLY one option per request:
  1) expiresIn ("30s", "2m", "1h", "7d", or seconds)
  2) expiresAt (future Unix timestamp or ISO date)
  3) permanent: true (never expires)
- Check that any date is in the future before sending.
- Show "Never expires" when the response has expiresAt: null.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-list-paginate",
    title: "List & paginate links",
    tag: "GET /api/v1/links",
    whenToUse: "Load your links in pages, or fetch all pages safely with a loop.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Fetch my links from GET ${base}/api/v1/links using Authorization: Bearer <${env}>.

REQUIREMENTS
- Query params: limit (1 to 100, default 20) and optional cursor.
- Response shape: { data, pagination: { limit, nextCursor, hasMore } }.
- Add a helper to load all pages by sending nextCursor while hasMore is true.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-delete-link",
    title: "Delete a link & clear cache",
    tag: "DELETE /links/{id}",
    whenToUse: "Safely delete one of your links by slug and handle missing/forbidden errors.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Write deleteShortLink(slug) calling DELETE ${base}/api/v1/links/{id} with Authorization: Bearer <${env}>.

REQUIREMENTS
- URL-encode slug before putting it in the path.
- Return { success: true, id } on 200 (cache clears automatically).
- On 404 say "Link not found". On 403 say "You don't own this link". Do not retry either.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-analytics",
    title: "Pull 30-day analytics",
    tag: "GET /analytics",
    whenToUse: "Show total clicks, top countries, and daily chart data for any slug.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Write getLinkAnalytics(slug) calling GET ${base}/api/v1/links/{id}/analytics with Authorization: Bearer <${env}>.

REQUIREMENTS
- Response shape: { id, clicks, countries, timeline }.
- countries is already sorted highest to lowest.
- Each timeline item is { date, clicks, uniqueVisitors }.
- Handle empty timeline, 404 (not found), and 403 (not your link) cleanly.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-check-slug",
    title: "Live slug availability check",
    tag: "GET /api/check-slug",
    whenToUse: "Show instant Available / Taken feedback while a user types a custom alias.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Add a live custom-alias check calling GET ${base}/api/check-slug?slug=<name>.

REQUIREMENTS
- No API key is needed (public route).
- Wait 350ms after typing stops before calling the API.
- Ignore outdated responses from older keystrokes.
- Read { available: true | false } and handle 429 gracefully.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-retry-errors",
    title: "Rate-limit & error retry wrapper",
    tag: "Resilience",
    whenToUse: "Automatically retry temporary hiccups while failing fast on real mistakes.",
    build: (raw) => {
      const base = sanitizeBaseUrl(raw.baseUrl);
      const env = sanitizeEnvVar(raw.envVar);
      return `GOAL
Wrap my ${base} XURL API calls (using ${env}) in a safe fetch helper.

REQUIREMENTS
- Read the API's { error } message on every non-2xx response.
- Retry ONLY on 429 and 5xx (wait 1s, 2s, 4s; max 3 retries).
- Never retry 400, 401, 403, 404, or 409 — fail immediately with a clear message.
- ${stackInstruction(raw.stack, env)}`;
    },
  },
  {
    id: "prompt-agent-tools",
    title: "AI Agent Tool Schema (JSON)",
    tag: "OpenAI / Claude / MCP",
    whenToUse: "Plug XURL directly into ChatGPT, Claude, Gemini, LangChain, or an MCP server.",
    build: (raw) => AGENT_TOOLS_JSON(raw),
  },
];
