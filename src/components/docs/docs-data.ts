export type DocsTabId = "overview" | "quickstart" | "reference" | "guides" | "errors" | "ai" | "keys";
export type CodeLang = "curl" | "javascript" | "python";

export interface ParamRow {
  name: string;
  type: string;
  required?: boolean;
  description: string;
}

export interface EndpointDoc {
  id: string;
  method: "POST" | "GET" | "DELETE";
  path: string;
  title: string;
  summary: string;
  tip?: string;
  auth: string;
  headers?: ParamRow[];
  queryParams?: ParamRow[];
  pathParams?: ParamRow[];
  bodyParams?: ParamRow[];
  statusCodes: { code: number; label: string; description: string }[];
  snippets: Record<CodeLang, string>;
  responseSample: string;
  responseStatus: string;
}

export const DOCS_TABS: { id: DocsTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "quickstart", label: "Quickstart" },
  { id: "reference", label: "API Reference" },
  { id: "guides", label: "Guides" },
  { id: "errors", label: "Errors" },
  { id: "ai", label: "AI Prompts" },
  { id: "keys", label: "API Keys" },
];

export const BASE_URL = "https://xurl.eu.cc";

export const OVERVIEW_CAPABILITIES = [
  {
    id: "create-links",
    bannerLabel: "Links",
    tag: "POST /api/v1/links",
    title: "Create Links",
    subtitle: "Turn any long link into a clean short URL or pick your own custom name.",
    accent: "from-[#09121a] via-[#133246] to-[#2c6b74]",
    targetTab: "reference" as DocsTabId,
    targetId: "post-links",
  },
  {
    id: "expiration",
    bannerLabel: "TTL",
    tag: "Flexible expiry",
    title: "Smart Expiry",
    subtitle: "Keep links forever, or set simple durations like \"1h\" or \"7d\".",
    accent: "from-[#141118] via-[#2f2338] to-[#7a4f38]",
    targetTab: "guides" as DocsTabId,
    targetId: "guide-expiration",
  },
  {
    id: "analytics",
    bannerLabel: "Stats",
    tag: "GET /analytics",
    title: "30-Day Rollups",
    subtitle: "See total clicks, unique visitors, and top countries for any link.",
    accent: "from-[#0d1712] via-[#1c3a2c] to-[#3f6f4c]",
    targetTab: "reference" as DocsTabId,
    targetId: "get-link-analytics",
  },
  {
    id: "protection",
    bannerLabel: "Shield",
    tag: "Built-in safety",
    title: "Abuse Shield",
    subtitle: "Automatic rate limits and URL safety checks keep every link reliable.",
    accent: "from-[#111111] via-[#262626] to-[#525252]",
    targetTab: "errors" as DocsTabId,
    targetId: "errors-rate-limits",
  },
];

export const QUICKSTART_SNIPPETS: Record<CodeLang, string> = {
  curl: `# Create a short link with a custom alias
curl -X POST ${BASE_URL}/api/v1/links \\
  -H "Authorization: Bearer xurl_live_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com/product-launch",
    "customSlug": "launch",
    "title": "Launch Campaign"
  }'`,
  javascript: `// Create a short link in Node.js or the browser
const res = await fetch("${BASE_URL}/api/v1/links", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.XURL_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    url: "https://example.com/product-launch",
    customSlug: "launch",
    title: "Launch Campaign",
  }),
});

const data = await res.json();
console.log(data.shortUrl); // https://xurl.eu.cc/launch`,
  python: `# Create a short link with Python requests
import os
import requests

response = requests.post(
    "${BASE_URL}/api/v1/links",
    headers={
        "Authorization": f"Bearer {os.environ['XURL_API_KEY']}",
        "Content-Type": "application/json",
    },
    json={
        "url": "https://example.com/product-launch",
        "customSlug": "launch",
        "title": "Launch Campaign",
    },
)

data = response.json()
print(data["shortUrl"])  # https://xurl.eu.cc/launch`,
};

export const ENDPOINTS: EndpointDoc[] = [
  {
    id: "post-links",
    method: "POST",
    path: "/api/v1/links",
    title: "Create a short link",
    summary:
      "Turns a long web address into a short XURL link. You can let XURL pick a random code, choose your own custom alias, and decide if the link ever expires.",
    tip: "Send the destination link as \"url\" (not \"originalUrl\"). Omit \"customSlug\" if you want a fast auto-generated code.",
    auth: "API Key required",
    headers: [
      {
        name: "Authorization",
        type: "string",
        required: true,
        description: "Your secret key in the format: Bearer xurl_live_...",
      },
      {
        name: "Content-Type",
        type: "string",
        required: true,
        description: "Always send application/json.",
      },
    ],
    bodyParams: [
      {
        name: "url",
        type: "string",
        required: true,
        description: "The full link you want to shorten. Must start with http:// or https://.",
      },
      {
        name: "customSlug",
        type: "string",
        description: "Your own short name after the slash (letters, numbers, and hyphens only).",
      },
      {
        name: "title",
        type: "string",
        description: "A friendly label to help you recognize this link inside your dashboard.",
      },
      {
        name: "expiresIn",
        type: "number | string",
        description: "How long the link stays active — pass seconds or text like \"30s\", \"2m\", \"1h\", or \"7d\".",
      },
      {
        name: "expiresAt",
        type: "number | string",
        description: "An exact future date/time as a Unix timestamp or ISO date string.",
      },
      {
        name: "permanent",
        type: "boolean",
        description: "Pass true to make sure the link never expires.",
      },
    ],
    statusCodes: [
      { code: 201, label: "Created", description: "Your new short link is live and ready to share." },
      { code: 400, label: "Bad Request", description: "Check that url is valid and any expiry is in the future." },
      { code: 401, label: "Unauthorized", description: "Your API key is missing or incorrect." },
      { code: 403, label: "Forbidden", description: "You hit your plan limit — upgrade to create more links." },
      { code: 409, label: "Conflict", description: "That custom alias is already taken. Try another name." },
      { code: 429, label: "Rate Limited", description: "Too many requests at once. Pause a second and retry." },
    ],
    snippets: {
      curl: `curl -X POST ${BASE_URL}/api/v1/links \\
  -H "Authorization: Bearer xurl_live_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com/release-notes",
    "customSlug": "release",
    "title": "Release Notes",
    "expiresIn": "7d"
  }'`,
      javascript: `const res = await fetch("${BASE_URL}/api/v1/links", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.XURL_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    url: "https://example.com/release-notes",
    customSlug: "release",
    title: "Release Notes",
    expiresIn: "7d",
  }),
});

const created = await res.json();`,
      python: `import os, requests

res = requests.post(
    "${BASE_URL}/api/v1/links",
    headers={"Authorization": f"Bearer {os.environ['XURL_API_KEY']}"},
    json={
        "url": "https://example.com/release-notes",
        "customSlug": "release",
        "title": "Release Notes",
        "expiresIn": "7d",
    },
)
created = res.json()`,
    },
    responseStatus: "201 Created",
    responseSample: `{
  "id": "release",
  "shortUrl": "https://xurl.eu.cc/release",
  "url": "https://example.com/release-notes",
  "createdAt": 1735128000000,
  "expiresAt": 1735732800000
}`,
  },
  {
    id: "get-links",
    method: "GET",
    path: "/api/v1/links",
    title: "List short links",
    summary:
      "Fetches all links created by your account, starting with the newest first. Each item includes its status, click count, and expiry date.",
    tip: "If pagination.hasMore is true, pass pagination.nextCursor as the cursor query param to load the next page.",
    auth: "API Key required",
    queryParams: [
      {
        name: "limit",
        type: "number",
        description: "How many links to return in one call (1 to 100). Defaults to 20.",
      },
      {
        name: "cursor",
        type: "number",
        description: "Timestamp from the previous response's nextCursor field to load older links.",
      },
    ],
    statusCodes: [
      { code: 200, label: "OK", description: "Returned your page of links." },
      { code: 401, label: "Unauthorized", description: "Check your Authorization Bearer key." },
      { code: 429, label: "Rate Limited", description: "Slow down requests briefly and retry." },
    ],
    snippets: {
      curl: `curl "${BASE_URL}/api/v1/links?limit=20" \\
  -H "Authorization: Bearer xurl_live_your_api_key"`,
      javascript: `const res = await fetch("${BASE_URL}/api/v1/links?limit=20", {
  headers: {
    Authorization: \`Bearer \${process.env.XURL_API_KEY}\`,
  },
});

const { data, pagination } = await res.json();`,
      python: `import os, requests

res = requests.get(
    "${BASE_URL}/api/v1/links",
    params={"limit": 20},
    headers={"Authorization": f"Bearer {os.environ['XURL_API_KEY']}"},
)
payload = res.json()`,
    },
    responseStatus: "200 OK",
    responseSample: `{
  "data": [
    {
      "id": "release",
      "shortUrl": "https://xurl.eu.cc/release",
      "url": "https://example.com/release-notes",
      "title": "Release Notes",
      "clicks": 128,
      "createdAt": 1735128000000,
      "expiresAt": null,
      "status": "active"
    }
  ],
  "pagination": {
    "limit": 20,
    "nextCursor": null,
    "hasMore": false
  }
}`,
  },
  {
    id: "delete-link",
    method: "DELETE",
    path: "/api/v1/links/{id}",
    title: "Delete a short link",
    summary:
      "Removes a short link permanently and clears its cache so visitors stop being redirected right away.",
    tip: "Pass the short slug (for example \"release\") as {id}. You can only delete links created by your own account.",
    auth: "API Key required",
    pathParams: [
      {
        name: "id",
        type: "string",
        required: true,
        description: "The short slug you want to delete (for example: release).",
      },
    ],
    statusCodes: [
      { code: 200, label: "OK", description: "Link deleted and removed from cache." },
      { code: 401, label: "Unauthorized", description: "Missing or invalid API key." },
      { code: 403, label: "Forbidden", description: "You can't delete a link owned by another account." },
      { code: 404, label: "Not Found", description: "No link matches that slug." },
    ],
    snippets: {
      curl: `curl -X DELETE ${BASE_URL}/api/v1/links/release \\
  -H "Authorization: Bearer xurl_live_your_api_key"`,
      javascript: `const res = await fetch("${BASE_URL}/api/v1/links/release", {
  method: "DELETE",
  headers: {
    Authorization: \`Bearer \${process.env.XURL_API_KEY}\`,
  },
});

const result = await res.json();`,
      python: `import os, requests

res = requests.delete(
    "${BASE_URL}/api/v1/links/release",
    headers={"Authorization": f"Bearer {os.environ['XURL_API_KEY']}"},
)
result = res.json()`,
    },
    responseStatus: "200 OK",
    responseSample: `{
  "success": true,
  "id": "release"
}`,
  },
  {
    id: "get-link-analytics",
    method: "GET",
    path: "/api/v1/links/{id}/analytics",
    title: "Retrieve link analytics",
    summary:
      "Returns the last 30 days of click stats for a single link — including total clicks, top countries, and daily totals.",
    tip: "Countries are returned sorted from highest clicks to lowest, ready to display directly in a summary card.",
    auth: "API Key required",
    pathParams: [
      {
        name: "id",
        type: "string",
        required: true,
        description: "The short slug you want to check stats for.",
      },
    ],
    statusCodes: [
      { code: 200, label: "OK", description: "Returned 30-day click summary." },
      { code: 401, label: "Unauthorized", description: "Missing or invalid API key." },
      { code: 403, label: "Forbidden", description: "That link belongs to someone else." },
      { code: 404, label: "Not Found", description: "No link matches that slug." },
    ],
    snippets: {
      curl: `curl ${BASE_URL}/api/v1/links/release/analytics \\
  -H "Authorization: Bearer xurl_live_your_api_key"`,
      javascript: `const res = await fetch("${BASE_URL}/api/v1/links/release/analytics", {
  headers: {
    Authorization: \`Bearer \${process.env.XURL_API_KEY}\`,
  },
});

const stats = await res.json();`,
      python: `import os, requests

res = requests.get(
    "${BASE_URL}/api/v1/links/release/analytics",
    headers={"Authorization": f"Bearer {os.environ['XURL_API_KEY']}"},
)
stats = res.json()`,
    },
    responseStatus: "200 OK",
    responseSample: `{
  "id": "release",
  "clicks": 128,
  "countries": ["IN", "US", "GB"],
  "timeline": [
    {
      "date": "2026-12-24",
      "clicks": 42,
      "uniqueVisitors": 31
    },
    {
      "date": "2026-12-25",
      "clicks": 86,
      "uniqueVisitors": 64
    }
  ]
}`,
  },
  {
    id: "check-slug",
    method: "GET",
    path: "/api/check-slug",
    title: "Check slug availability",
    summary:
      "Quickly check if a custom name is free before you try to create a link with it. No API key needed.",
    tip: "Great for showing instant \"Available\" or \"Already taken\" feedback in your own forms.",
    auth: "Public (no key needed)",
    queryParams: [
      {
        name: "slug",
        type: "string",
        required: true,
        description: "The custom alias you want to check.",
      },
    ],
    statusCodes: [
      { code: 200, label: "OK", description: "Returns true if free, false if taken." },
      { code: 429, label: "Rate Limited", description: "Too many checks from this IP. Wait a moment." },
    ],
    snippets: {
      curl: `curl "${BASE_URL}/api/check-slug?slug=my-alias"`,
      javascript: `const res = await fetch("${BASE_URL}/api/check-slug?slug=my-alias");
const { available } = await res.json();`,
      python: `import requests

res = requests.get("${BASE_URL}/api/check-slug", params={"slug": "my-alias"})
available = res.json()["available"]`,
    },
    responseStatus: "200 OK",
    responseSample: `{
  "available": true
}`,
  },
];

export const EXPIRY_FORMATS: ParamRow[] = [
  { name: "permanent", type: "boolean", description: "Set to true so your link never expires." },
  { name: "expiresAt", type: "number | string", description: "A future Unix timestamp (seconds or ms) or ISO date string." },
  { name: "expiresIn", type: "number | string", description: "Simple duration text like \"30s\", \"2m\", \"1h\", \"7d\", or \"1y\"." },
  { name: "ttlSeconds / ttl_seconds", type: "number", description: "Lifetime in seconds from now." },
  { name: "ttlMinutes / ttl_minutes", type: "number", description: "Lifetime in minutes from now." },
  { name: "ttlHours / ttl_hours", type: "number", description: "Lifetime in hours from now." },
  { name: "ttlDays / ttl_days", type: "number", description: "Lifetime in days from now." },
  { name: "ttlMs / ttl_ms", type: "number", description: "Lifetime in milliseconds from now." },
];

export const ERROR_CODES = [
  {
    code: "400",
    name: "Bad Request",
    meaning: "Something in the request was missing or formatted incorrectly (like a bad URL or past expiry date).",
    fix: "Double-check that \"url\" starts with http:// or https:// and any expiry time is in the future.",
  },
  {
    code: "401",
    name: "Unauthorized",
    meaning: "Your API key is missing, mistyped, or has been rotated.",
    fix: "Copy your current key from /dashboard/api and send it as: Authorization: Bearer YOUR_KEY.",
  },
  {
    code: "403",
    name: "Forbidden",
    meaning: "You've reached your plan's link limit, or you tried to access a link owned by someone else.",
    fix: "Check your quota on /dashboard and make sure you're requesting your own slugs.",
  },
  {
    code: "404",
    name: "Not Found",
    meaning: "We couldn't find a short link with that slug.",
    fix: "Call GET /api/v1/links to verify the exact slug name.",
  },
  {
    code: "409",
    name: "Conflict",
    meaning: "That custom alias is already in use.",
    fix: "Check free names with GET /api/check-slug?slug=... or leave customSlug empty.",
  },
  {
    code: "429",
    name: "Too Many Requests",
    meaning: "You're sending requests faster than the current rate limit allows.",
    fix: "Wait a second or two and retry automatically with a short backoff.",
  },
  {
    code: "500",
    name: "Server Error",
    meaning: "Something went wrong on our side while processing your request.",
    fix: "Retry after a brief pause. Most temporary issues clear right away.",
  },
];
