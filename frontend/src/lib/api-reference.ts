export type Language = 'curl' | 'ts' | 'py';
export type EndpointId = 'chat' | 'search' | 'documents' | 'summary' | 'usage' | 'health';

type Endpoint = { id: EndpointId; method: 'GET' | 'POST'; path: string; description: string; status: 200 | 201; requestPath: string; body?: Record<string, unknown>; fields: [string, string, string][]; response: Record<string, unknown> };

export function apiBaseUrl(configured?: string): string {
  return (configured || 'http://localhost:3001').trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

const question = 'What is the approved equipment return process?';
const documentId = '00000000-0000-4000-8000-000000000001';
const timestamp = '2026-01-01T00:00:00.000Z';
export const endpoints: Endpoint[] = [
  {
    id: 'chat', method: 'POST', path: '/chat', requestPath: '/chat', status: 201,
    description: 'Submit a one-shot question against the workspace knowledge base. Read the decision state and sources before presenting an answer. Do not pass browser-controlled conversation IDs.',
    body: { message: question, mode: 'answer' },
    fields: [
      ['message', 'Required · string', '1–1,000 characters. Use an operational question.'],
      ['mode', 'Optional · string', 'answer (default), summary, or exact.'],
      ['conversationId', 'Optional · UUID', 'Omit for one-shot requests. Only use server-managed IDs for conversations created through this workspace’s REST API. Foreign or non-API conversations are not found (404). Keep portal widgets one-shot.'],
      ['stream', 'Optional · boolean', 'Accepted in the DTO; this endpoint currently returns a JSON response, not an event stream.'],
    ],
    response: {
      id: '00000000-0000-4000-8000-000000000002',
      answer: 'There is not enough verified evidence to establish an answer.',
      conversationId: '00000000-0000-4000-8000-000000000003',
      decisionState: 'CANNOT_ESTABLISH',
      missingEvidenceGap: 'An approved procedure is required.',
      evaluations: [],
      sources: [],
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      model: 'configured-model', latencyMs: 50,
    },
  },
  {
    id: 'search', method: 'POST', path: '/search', requestPath: '/search', status: 201,
    description: 'Search the workspace by query. Hybrid results include excerpts and vector, keyword, and combined ranking scores. A result is evidence to inspect, not a verified answer.',
    body: { query: 'equipment return process', limit: 3 },
    fields: [
      ['query', 'Required · string', '1–500 characters.'],
      ['limit', 'Optional · integer', '1–20 results; default 5.'],
    ],
    response: { results: [{ documentId, documentTitle: 'Example procedure', excerpt: 'Follow the approved procedure.', hybridScore: 0.9, vectorScore: 0.8, keywordScore: 1, chunkIndex: 0 }], query: 'equipment return process', totalResults: 1, latencyMs: 48 },
  },
  {
    id: 'documents', method: 'GET', path: '/documents', requestPath: '/documents?status=READY&limit=5&offset=0', status: 200,
    description: 'List document metadata in the authenticated workspace. Upload and manage documents in Knowledge Vault; this REST route is read-only.',
    fields: [
      ['status', 'Optional · string', 'Document status filter, e.g. READY. Omit to include all statuses.'],
      ['limit', 'Optional · integer', 'Default 20; maximum 100.'],
      ['offset', 'Optional · integer', 'Non-negative offset; default 0.'],
    ],
    response: { documents: [{ id: documentId, title: 'Example procedure', status: 'READY', chunkCount: 6, createdAt: timestamp }], total: 1, limit: 5, offset: 0 },
  },
  {
    id: 'summary', method: 'GET', path: '/documents/:id/summary', requestPath: '/documents/' + documentId + '/summary', status: 200,
    description: 'Get or generate a text summary for a workspace document. Replace the example UUID with a document ID returned from the list endpoint. Generation may invoke the configured AI provider.',
    fields: [['id', 'Required · UUID path parameter', 'ID of a document belonging to your workspace.']],
    response: { documentId, summary: 'Example summary of the approved procedure.', generatedAt: timestamp, cached: true },
  },
  {
    id: 'usage', method: 'GET', path: '/usage', requestPath: '/usage', status: 200,
    description: 'Read workspace usage counters, reporting period, and plan metadata. These are reporting values; tenant request throttling is enforced separately.',
    fields: [],
    response: { plan: 'start', period: { start: timestamp, end: timestamp }, messages: { used: 5, limit: 1000, remaining: 995 }, apiRequests: { used: 20, limit: 10000 } },
  },
  {
    id: 'health', method: 'GET', path: '/health', requestPath: '/health', status: 200,
    description: 'Check the authenticated API endpoint is responding. This response is a liveness signal, not proof that every provider, source or inference pipeline is healthy.',
    fields: [],
    response: { status: 'ok', version: '1.0.0', timestamp },
  },
];

export function requestExample(base: string, endpoint: Endpoint, language: Language): string {
  const url = apiBaseUrl(base) + '/api/v1' + endpoint.requestPath;
  const body = endpoint.body ? JSON.stringify(endpoint.body, null, 2) : undefined;
  if (language === 'curl') {
    return [
      '# Set MERIDAS_API_KEY in your shell/session first.',
      'curl --fail-with-body --silent --show-error \\',
      '  -X ' + endpoint.method + ' "' + url + '" \\',
      '  -H "x-api-key: $MERIDAS_API_KEY"' + (body ? ' \\' : ''),
      ...(body ? ['  -H "Content-Type: application/json" \\', "  --data '" + body + "'"] : []),
    ].join('\n');
  }
  if (language === 'ts') {
    return [
      '// Node.js 18+ — server only; never bundle this in a browser.',
      'const key = process.env.MERIDAS_API_KEY;',
      'if (!key) throw new Error("Missing MERIDAS_API_KEY");',
      '',
      'const response = await fetch(' + JSON.stringify(url) + ', {',
      '  method: "' + endpoint.method + '",',
      '  headers: {',
      '    "x-api-key": key,',
      ...(body ? ['    "Content-Type": "application/json",'] : []),
      '  },',
      ...(body ? ['  body: JSON.stringify(' + body + '),'] : []),
      '  signal: AbortSignal.timeout(20000),',
      '});',
      '',
      'const data = await response.json();',
      'if (!response.ok) throw new Error("Méridas HTTP " + response.status);',
      ...(endpoint.id === 'chat' ? ['console.log(data.decisionState, data.answer, data.sources);'] : ['console.log(data);']),
    ].join('\n');
  }
  return [
    '# Python 3.10+ · pip install requests',
    'import os',
    'import requests',
    '',
    'response = requests.' + endpoint.method.toLowerCase() + '(',
    '    ' + JSON.stringify(url) + ',',
    '    headers={"x-api-key": os.environ["MERIDAS_API_KEY"]},',
    ...(body ? ['    json=' + body.replace(/\n/g, '\n    ') + ','] : []),
    '    timeout=20,',
    ')',
    'response.raise_for_status()',
    'data = response.json()',
    ...(endpoint.id === 'chat' ? ['print(data["decisionState"], data["answer"], data["sources"])'] : ['print(data)']),
  ].join('\n');
}

export function widgetEnvironment(base: string): string {
  return [
    '# Host server only. Do not prefix these with NEXT_PUBLIC_.',
    'MERIDAS_BASE_URL=' + apiBaseUrl(base),
    'MERIDAS_API_KEY=YOUR_SERVER_SIDE_API_KEY',
    'MERIDAS_WIDGET_ORG_ID=org_YOUR_APPROVED_CLERK_ORG',
    'MERIDAS_WIDGET_ORIGIN=https://portal.example.com',
  ].join('\n');
}

// Complete, same-origin Next.js server route for a Clerk-protected private portal.
// Security boundary: the host must authorize its members for this entire Méridas workspace.
export const widgetServerExample = [
  '// app/api/meridas-widget/route.js',
  'import { auth } from "@clerk/nextjs/server";',
  '',
  'export const runtime = "nodejs";',
  'const reply = (body, status) => Response.json(body, {',
  '  status, headers: { "Cache-Control": "no-store" },',
  '});',
  '',
  'export async function POST(request) {',
  '  const key = process.env.MERIDAS_API_KEY;',
  '  const origin = process.env.MERIDAS_WIDGET_ORIGIN;',
  '  const memberOrg = process.env.MERIDAS_WIDGET_ORG_ID;',
  '  const base = process.env.MERIDAS_BASE_URL;',
  '  if (!key || !origin || !memberOrg || !base) {',
  '    return reply({ error: "Widget not configured" }, 503);',
  '  }',
  '  const { userId, orgId } = await auth();',
  '  if (!userId) return reply({ error: "Sign in first" }, 401);',
  '  if (orgId !== memberOrg || request.headers.get("origin") !== origin) {',
  '    return reply({ error: "Access restricted" }, 403);',
  '  }',
  '  if (!request.headers.get("content-type")?.startsWith("application/json")) {',
  '    return reply({ error: "Expected JSON" }, 415);',
  '  }',
  '  // Reject oversized bodies even without Content-Length.',
  '  const reader = request.body?.getReader();',
  '  if (!reader) return reply({ error: "Missing message" }, 400);',
  '  const decoder = new TextDecoder();',
  '  let size = 0, text = "";',
  '  try {',
  '    while (true) {',
  '      const { done, value } = await reader.read();',
  '      if (done) break;',
  '      size += value.byteLength;',
  '      if (size > 4096) {',
  '        await reader.cancel();',
  '        return reply({ error: "Request too large" }, 413);',
  '      }',
  '      text += decoder.decode(value, { stream: true });',
  '    }',
  '    text += decoder.decode();',
  '  } catch { return reply({ error: "Invalid request" }, 400); }',
  '  let input;',
  '  try { input = JSON.parse(text); }',
  '  catch { return reply({ error: "Invalid JSON" }, 400); }',
  '  const message = typeof input?.message === "string" ? input.message.trim() : "";',
  '  if (!message || message.length > 1000) {',
  '    return reply({ error: "Enter 1–1,000 characters" }, 400);',
  '  }',
  '  // Never forward caller-supplied tenant IDs, origin or conversation IDs.',
  '  try {',
  '    const target = new URL(base);',
  '    if (target.protocol !== "https:" || target.username || target.password) {',
  '      return reply({ error: "Invalid server configuration" }, 503);',
  '    }',
  '    const upstream = await fetch(new URL("/api/v1/chat", target), {',
  '      method: "POST", redirect: "error", cache: "no-store",',
  '      headers: { "x-api-key": key, "Content-Type": "application/json" },',
  '      body: JSON.stringify({ message, mode: "answer" }),',
  '      signal: AbortSignal.timeout(20000),',
  '    });',
  '    const data = await upstream.json();',
  '    if (!upstream.ok) {',
  '      if (upstream.status === 422 && data.code === "NO_DOCUMENTS") return reply({ error: "Upload approved source documents before asking" }, 422);',
  '      if (upstream.status === 422 && data.code === "NO_READY_DOCUMENTS") return reply({ error: "Sources are still indexing or need attention" }, 422);',
  '      if (upstream.status === 429) return reply({ error: "Rate limited", retryAfter: Number.isSafeInteger(data.retryAfter) ? data.retryAfter : 60 }, 429);',
  '      return reply({ error: "Méridas could not complete your request" }, 502);',
  '    }',
  '    if (typeof data.answer !== "string" || !["SUPPORTED", "CONDITIONAL", "CANNOT_ESTABLISH"].includes(data.decisionState)) {',
  '      return reply({ error: "Unexpected response" }, 502);',
  '    }',
  '    return reply({',
  '      answer: data.answer,',
  '      decisionState: data.decisionState,',
  '      sources: Array.isArray(data.sources) ? data.sources.map(s => ({',
  '        documentTitle: typeof s?.documentTitle === "string" ? s.documentTitle : "Untitled",',
  '      })) : [],',
  '    }, 200);',
  '  } catch { return reply({ error: "Méridas unavailable" }, 502); }',
  '}',
].join('\n');

export const widgetBrowserExample = [
  '<!-- Place inside a signed-in page on the SAME portal. -->',
  '<details style="max-width: 24rem">',
  '  <summary>Ask Méridas</summary>',
  '  <form id="meridas-question">',
  '    <label for="meridas-message">Question</label>',
  '    <textarea id="meridas-message" required maxlength="1000"></textarea>',
  '    <button type="submit">Ask</button>',
  '  </form>',
  '  <p id="meridas-answer" role="status" aria-live="polite"></p>',
  '</details>',
  '<script>',
  '  const form = document.getElementById("meridas-question");',
  '  const answer = document.getElementById("meridas-answer");',
  '  const button = form.querySelector("button");',
  '  form.addEventListener("submit", async (event) => {',
  '    event.preventDefault();',
  '    if (button.disabled) return;',
  '    button.disabled = true;',
  '    answer.textContent = "Retrieving evidence…";',
  '    try {',
  '      const response = await fetch("/api/meridas-widget", {',
  '        method: "POST", credentials: "same-origin",',
  '        headers: { "Content-Type": "application/json" },',
  '        body: JSON.stringify({ message: document.getElementById("meridas-message").value }),',
  '      });',
  '      const data = await response.json();',
  '      if (!response.ok) { answer.textContent = data.error || "Request failed"; return; }',
  '      const refs = (data.sources || []).map(s => s.documentTitle).join(", ");',
  '      answer.textContent = data.decisionState + ": " + data.answer +',
  '        (refs ? " Sources: " + refs : "");',
  '    } catch { answer.textContent = "Unable to reach Méridas."; }',
  '    finally { button.disabled = false; }',
  '  });',
  '</script>',
].join('\n');
