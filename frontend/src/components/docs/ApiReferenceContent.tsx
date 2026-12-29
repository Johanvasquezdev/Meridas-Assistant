'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Check, Compass, Copy, HeartPulse, Key, Lock, Scale, Terminal, AlertTriangle, MessageSquare, Search, FileText, Activity, ShieldCheck } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { apiBaseUrl, endpoints, requestExample, widgetEnvironment, widgetServerExample, widgetBrowserExample } from '@/lib/api-reference';
import type { EndpointId, Language } from '@/lib/api-reference';

const base = apiBaseUrl(process.env.NEXT_PUBLIC_API_URL);
const keyPlaceholder = 'YOUR_SERVER_SIDE_API_KEY';
type Section = 'getting-started' | 'authentication' | 'verification-protocol' | 'widget-integration' | 'rate-limits' | EndpointId;

const groups = [
  { title: 'Architecture & Overview', items: [
    { id: 'getting-started', label: 'Getting Started', icon: BookOpen },
    { id: 'authentication', label: 'Authentication & Tokens', icon: Lock },
    { id: 'verification-protocol', label: 'Evidence Verification Protocol', icon: Scale },
    { id: 'widget-integration', label: 'Embeddable Widget', icon: Compass },
  ] },
  { title: 'REST Endpoints', items: endpoints.map(e => ({
    id: e.id, label: e.path, method: e.method,
    icon: e.id === 'chat' ? MessageSquare : e.id === 'search' ? Search : e.id === 'usage' ? Activity : e.id === 'health' ? HeartPulse : FileText,
  })) },
  { title: 'Governance & Ops', items: [{ id: 'rate-limits', label: 'Rate Limits & Errors', icon: AlertTriangle }] },
];

const card = 'rounded-[14px] border border-[#2A2832] bg-[#1C1B20] p-4 sm:p-5 space-y-3';
const muted = 'text-sm text-[#A5A3AD] leading-relaxed';
const sectionTitle = 'text-xs font-mono font-bold uppercase tracking-wider text-[#A5A3AD]';
const codeStyle = 'text-[#DFB943] font-mono text-xs break-all';

function CodeBlock({ title, snippet, label = 'code' }: { title: string; snippet: string; label?: string }) {
  const { show: toast } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
      toast('Complete snippet copied');
    } catch {
      toast('Clipboard unavailable. Select and copy the code manually.');
    }
  }
  return (
    <div className="min-w-0 rounded-[12px] border border-[#2A2832] bg-[#151417]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2832] px-4 py-3">
        <h3 className={sectionTitle}>{title}</h3>
        <button type="button" onClick={() => void copy()}
          className="inline-flex items-center gap-2 rounded-[6px] border border-[#3F3B48] px-2.5 py-1.5 text-xs text-[#A5A3AD] hover:text-[#F7F3EA] focus-visible:outline-2 focus-visible:outline-[#C9A227]"
          aria-label={'Copy ' + label}>
          {copied ? <Check size={14} className="text-emerald-400" aria-hidden /> : <Copy size={14} aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre tabIndex={0} aria-label={title + '. Scroll to read the full snippet.'}
        className="chat-scrollbar max-h-[26rem] min-w-0 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#DFB943] focus-visible:outline-2 focus-visible:outline-[#C9A227]">
        <code>{snippet}</code>
      </pre>
      <div className="border-t border-[#2A2832] px-4 py-2 text-[11px] text-[#A5A3AD]">Scroll inside to view long snippets. Copy includes every line.</div>
    </div>
  );
}

function RequestExamples({ endpointId }: { endpointId: EndpointId }) {
  const endpoint = endpoints.find(item => item.id === endpointId)!;
  const [language, setLanguage] = useState<Language>('curl');
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className={sectionTitle}>Example request</h3>
        <div role="group" aria-label="Request example language" className="inline-flex rounded-[6px] border border-[#2A2832] bg-[#151417] p-1">
          {(['curl', 'ts', 'py'] as const).map(lang => (
            <button key={lang} type="button" aria-pressed={language === lang}
              onClick={() => setLanguage(lang)}
              className={'rounded px-3 py-1 text-xs font-mono font-semibold focus-visible:outline-2 focus-visible:outline-[#C9A227] ' + (language === lang ? 'bg-[#9E1B32] text-[#F7F3EA]' : 'text-[#A5A3AD] hover:text-[#F7F3EA]')}>
              {lang === 'curl' ? 'cURL' : lang === 'ts' ? 'TypeScript' : 'Python'}
            </button>
          ))}
        </div>
      </div>
      <CodeBlock key={language} title={language === 'ts' ? 'Node.js 18+ (server only)' : language === 'py' ? 'Python 3.10+' : 'Shell (server only)'} label="request example" snippet={requestExample(base, endpoint, language)} />
    </div>
  );
}

function SectionHeading({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  return <div className="space-y-2"><p className="text-[11px] font-mono uppercase tracking-wider text-[#C9A227] font-bold">{label}</p><h2 className="text-2xl font-bold text-[#F7F3EA]">{title}</h2><p className={muted}>{children}</p></div>;
}

export default function ApiReferenceContent() {
  const [active, setActive] = useState<Section>('getting-started');
  const content = useRef<HTMLElement>(null);
  function select(section: Section) {
    setActive(section);
    requestAnimationFrame(() => {
      if (content.current) {
        content.current.focus({ preventScroll: true });
        content.current.scrollIntoView({ block: 'start' });
      }
    });
  }
  useEffect(() => {
    if (window.location.hash === '#widget') setActive('widget-integration');
  }, []);
  const endpoint = endpoints.find(e => e.id === active);
  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="space-y-4 border-b border-[#2A2832] pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-[#C9A227]"><Terminal size={18} aria-hidden /> Developer Architecture</p>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <Link href="/dashboard/settings/widget" className="rounded-[8px] border border-[#2A2832] bg-[#1C1B20] px-3 py-2 text-[#F7F3EA] hover:border-[#C9A227]">Widget settings</Link>
            <Link href="/dashboard/chat" className="flex items-center gap-2 rounded-[8px] border border-[#C9A227]/40 bg-[#9E1B32] px-3 py-2 text-[#F7F3EA] hover:bg-[#BA243F]">Query console <ArrowRight size={14} aria-hidden /></Link>
          </div>
        </div>
        <h1 className="text-3xl font-bold text-[#F7F3EA]">API Governance &amp; Reference</h1>
        <p className={muted}>Develop evidence-centered integrations with MERIDAS. Explore the REST contract, request examples, source verification and a secure widget pattern for your private portal.</p>
        <div className={card}>
          <div className="flex items-start gap-3"><Key className="shrink-0 text-[#C9A227]" size={18} aria-hidden /><div><h2 className="text-sm font-semibold text-[#F7F3EA]">Server-side API key</h2><p className={muted}>Generate or rotate your workspace key in <Link href="/dashboard/settings" className="text-[#DFB943] underline underline-offset-2">Settings</Link>. Copy it into your server secret manager when generated; rotating invalidates the prior key. Never put it in client code, HTML or a public build variable.</p></div></div>
          <p className={codeStyle}>{keyPlaceholder}</p>
          <p className="text-xs text-[#A5A3AD]">Requests use the <code className={codeStyle}>x-api-key</code> header. The text above is a placeholder, not a working credential.</p>
        </div>
      </header>
      <div className="grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-[minmax(12rem,16rem)_minmax(0,1fr)]">
        <nav aria-label="API documentation sections" className="min-w-0 space-y-6">
          <div className="lg:hidden">
            <label htmlFor="api-section" className={sectionTitle}>Documentation section</label>
            <select id="api-section" value={active} onChange={e => select(e.target.value as Section)}
              className="mt-2 w-full rounded-[8px] border border-[#3F3B48] bg-[#1C1B20] px-3 py-3 text-sm text-[#F7F3EA]">
              {groups.map(group => <optgroup key={group.title} label={group.title}>{group.items.map(item => <option key={item.id} value={item.id}>{'method' in item ? item.method + ' ' : ''}{item.label}</option>)}</optgroup>)}
            </select>
          </div>
          <div className="hidden space-y-6 lg:block">
            {groups.map(group => <div key={group.title} className="space-y-1">
              <h3 className={sectionTitle + ' px-3'}>{group.title}</h3>
              {group.items.map(item => {
                const Icon = item.icon;
                const selected = active === item.id;
                return <button key={item.id} type="button" aria-current={selected ? 'page' : undefined} onClick={() => select(item.id as Section)}
                  className={'flex w-full items-center justify-between gap-2 rounded-[8px] border px-3 py-2.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#C9A227] ' + (selected ? 'border-[#C9A227]/40 bg-[#9E1B32]/15 font-semibold text-[#F7F3EA]' : 'border-transparent text-[#A5A3AD] hover:bg-[#1C1B20] hover:text-[#F7F3EA]')}>
                  <span className="flex min-w-0 items-center gap-2"><Icon size={15} className="shrink-0" aria-hidden /><span className="break-words">{item.label}</span></span>
                  {'method' in item && <span className={'shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ' + (item.method === 'GET' ? 'bg-blue-500/10 text-blue-300' : 'bg-emerald-500/10 text-emerald-300')}>{item.method}</span>}
                </button>;
              })}
            </div>)}
            <div className={card}><p className="flex items-center gap-2 text-xs font-semibold text-[#F7F3EA]"><ShieldCheck size={15} className="text-[#C9A227]" aria-hidden /> Evidence contract</p><p className="text-xs leading-relaxed text-[#A5A3AD]">Inspect decisionState and citations before presenting an operational answer.</p></div>
          </div>
        </nav>
        <section ref={content} tabIndex={-1} aria-label="Documentation content" className="min-w-0 scroll-mt-4 space-y-6 outline-none">
          {active === 'getting-started' && <>
            <SectionHeading label="Introduction" title="Getting Started with MERIDAS">Evidence first. Answer second. Query only sources your workspace is authorized to access. A refusal or conditional answer is meaningful output, not an HTTP failure.</SectionHeading>
            <div className={card}>
              <h3 className={sectionTitle}>API base URLs</h3>
              <div className="grid gap-3 text-xs">
                <div className="space-y-1 rounded-[8px] border border-[#2A2832] bg-[#151417] p-3"><p className="text-[#A5A3AD]">Configured API gateway</p><code className={codeStyle}>{base}/api/v1</code></div>
                <div className="space-y-1 rounded-[8px] border border-[#2A2832] bg-[#151417] p-3"><p className="text-[#A5A3AD]">Local development</p><code className={codeStyle}>http://localhost:3001/api/v1</code></div>
              </div>
            </div>
            <h3 className={sectionTitle}>Operational ingestion cycle</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[['01. Ingest', 'Upload approved procedures and reference documents in Knowledge Vault.'], ['02. Verify', 'Check document readiness, source coverage and conflicts.'], ['03. Serve', 'Send a request from your server and inspect the evidence decision.']].map(([title, copy]) => <div key={title} className={card}><h4 className="text-xs font-semibold text-[#DFB943]">{title}</h4><p className={muted}>{copy}</p></div>)}
            </div>
            <RequestExamples endpointId="chat" />
            <div className={card}><h3 className="text-sm font-semibold text-[#F7F3EA]">Integrating a portal?</h3><p className={muted}>Use the authenticated, same-origin widget example. The workspace key stays on your server.</p><button type="button" onClick={() => select('widget-integration')} className="text-sm font-semibold text-[#DFB943] underline underline-offset-2">Read the widget integration guide</button></div>
          </>}
          {active === 'authentication' && <>
            <SectionHeading label="Security Architecture" title="Authentication &amp; Cryptography">The REST API resolves the tenant from a high-entropy workspace key in the x-api-key header. A Bearer token is not accepted for this REST surface; Clerk sessions are for the dashboard.</SectionHeading>
            <CodeBlock title="Ingress headers" label="authentication headers" snippet={'x-api-key: ' + keyPlaceholder + '\nContent-Type: application/json'} />
            <div className={card}><h3 className="text-sm font-semibold text-[#F7F3EA]">Store and rotate keys safely</h3><ul className={muted + ' list-disc space-y-2 pl-5'}><li>Generated keys use the mrd_live_ prefix and 64 hexadecimal characters.</li><li>Store the key in your server environment or secret manager; only the SHA-256 digest is stored by Méridas.</li><li>One workspace key grants access to that workspace. Never send it to a browser, URL, public config or logs.</li><li>After rotating, update every trusted server integration and verify the old key is no longer accepted.</li></ul></div>
          </>}
          {active === 'verification-protocol' && <>
            <SectionHeading label="Decision Contract" title="Evidence Verification Protocol">A chat response includes a decision state derived from source evidence. Interpret that state before treating an answer as an operational instruction.</SectionHeading>
            <div className="grid gap-3">
              {[['SUPPORTED','Retrieved evidence supports the result. Inspect citations before acting.'],['CONDITIONAL','The evidence is incomplete or has qualifications. Keep the caveats visible.'],['CANNOT_ESTABLISH','Evidence is missing, conflicting, or inadequate. Do not substitute a guess.']].map(([state, detail]) => <div className={card} key={state}><code className={codeStyle}>{state}</code><p className={muted}>{detail}</p></div>)}
            </div>
            <CodeBlock title="Illustrative evaluation object" label="evaluation example" snippet={JSON.stringify({ claim: "Return equipment using the approved procedure.", passageId: "example-passage", passageText: "Use the approved return process.", documentTitle: "Example procedure", relationship: "SUPPORTS", score: 0.9, rationale: "The retrieved passage supports this claim." }, null, 2)} />
            <p className={muted}>Relationship values are SUPPORTS, CONTRADICTS and NEUTRAL. Scores and source excerpts are evidence for review, not a guarantee of correctness.</p>
          </>}
          {active === 'widget-integration' && <>
            <SectionHeading label="Authenticated portal integration" title="Embeddable Widget">Embed a small browser form in an authenticated internal portal. The form calls your own same-origin server route, which authenticates membership and sends the workspace key to the MERIDAS REST API. This is a host integration example, not a public Méridas script tag.</SectionHeading>
            <div className={card}><h3 className="text-sm font-semibold text-[#F7F3EA]">Browser → Portal server → MERIDAS</h3><p className={muted}>The browser sends only the question and its existing host session. The host server authorizes the user for the selected workspace, validates same origin, and sends a one-shot <code className={codeStyle}>POST /api/v1/chat</code> request. It returns a minimal answer, decision state, and document titles.</p></div>
            <div className={card}><h3 className="text-sm font-semibold text-[#F7F3EA]">1. Configure a private host</h3><p className={muted}>Use a Next.js App Router portal with Clerk configured, including clerkMiddleware and an active organization containing only people authorized for this entire Méridas workspace. Set these values in your host server secret manager. Use HTTPS in deployment. Apply host-side per-user throttling and ingress limits before publishing.</p></div>
            <CodeBlock title="Host server environment" label="widget server environment" snippet={widgetEnvironment(base)} />
            <h3 className="text-sm font-semibold text-[#F7F3EA]">2. Create the server route</h3><p className={muted}>Add the route below to your host portal. It does not accept tenant IDs or conversation IDs from the browser, checks membership and exact origin, and never forwards the ingress key to the client.</p>
            <CodeBlock title="app/api/meridas-widget/route.js" label="widget server route" snippet={widgetServerExample} />
            <h3 className="text-sm font-semibold text-[#F7F3EA]">3. Add the browser widget</h3><p className={muted}>Insert the markup in a signed-in page on that same host. If your portal has a strict CSP, move the script to a permitted external file or add your existing server-generated nonce rather than relaxing CSP. The form shows the decision state and source titles as text.</p>
            <CodeBlock title="Browser markup (no secret)" label="widget browser markup" snippet={widgetBrowserExample} />
            <div className={card}><h3 className="text-sm font-semibold text-[#F7F3EA]">Server-only widget routes</h3><p className={muted}>The existing widget-specific endpoints are separate from the verified REST chat contract. Keep them behind an authorized host integration:</p><dl className="space-y-3">{[['GET /widget/config','Read appearance and enabled state.'],['POST /widget/chat','Send a message (1–500 characters) and a server-managed sessionId UUID; optional recent conversationHistory, up to four items. The result is answer, sessionId, sources and messageCount, not the strict REST decision-state contract.'],['GET /widget/history/:sessionId','Read history. The trusted host must bind the session to its authorized user and never accept arbitrary browser-provided session IDs.']].map(([route, detail]) => <div key={route}><dt><code className={codeStyle}>{route}</code></dt><dd className={muted}>{detail}</dd></div>)}</dl><p className={muted}>A direct public script/iframe with scoped widget credentials is not enabled. The saved allowedOrigins setting is not an independent authorization or CORS guarantee. Widget appearance settings apply to the widget-specific configuration, not automatically to the host sample above. Do not add public origins or expose the workspace key.</p><Link href="/dashboard/settings/widget" className="inline-flex items-center gap-2 text-sm text-[#DFB943] underline">Configure widget appearance <ArrowRight size={14} aria-hidden /></Link></div>
          </>}
          {endpoint && <>
            <SectionHeading label={endpoint.method + ' · REST endpoint'} title={'/api/v1' + endpoint.path}>{endpoint.description}</SectionHeading>
            {endpoint.fields.length > 0 && <div className={card}><h3 className={sectionTitle}>Request parameters</h3><dl className="divide-y divide-[#2A2832]">{endpoint.fields.map(([name, type, detail]) => <div className="grid gap-1 py-3 sm:grid-cols-[minmax(8rem,1fr)_2fr]" key={name}><dt><code className={codeStyle}>{name}</code><p className="text-xs text-[#A5A3AD]">{type}</p></dt><dd className={muted}>{detail}</dd></div>)}</dl></div>}
            <RequestExamples endpointId={endpoint.id} />
            <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className={sectionTitle}>Illustrative response</h3><span className="font-mono text-xs text-emerald-300">HTTP {endpoint.status} {endpoint.status === 201 ? 'Created' : 'OK'}</span></div><CodeBlock title="JSON response" label="illustrative response" snippet={JSON.stringify(endpoint.response, null, 2)} /></div>
            <p className={muted}>Example data is illustrative. Actual responses depend on the authenticated workspace and configured providers.</p>
          </>}
          {active === 'rate-limits' && <>
            <SectionHeading label="Operational Resiliency" title="Rate Limits &amp; Error Handling">Every request goes through a per-tenant request limiter (default 20 requests per 60 seconds; configurable at deployment). The current limiter is instance-local. HTTP success alone does not mean that evidence was sufficient.</SectionHeading>
            <div className={card}><dl className="divide-y divide-[#2A2832]">{[
              ['200 / 201','GET success / POST accepted. Inspect decisionState on chat responses.'],
              ['400','Invalid body, parameters or UUID. Check endpoint field limits.'],
              ['401','Missing or invalid x-api-key. Check the server-side secret, never log it.'],
              ['403','Access denied or disabled widget; review authorization and configuration. Dashboard enrollment is separate.'],
              ['404','Document, API conversation or route not found. Verify the UUID, the authenticated workspace and conversation type.'],
              ['422','NO_DOCUMENTS: upload approved sources. NO_READY_DOCUMENTS: check indexing status and ingestion failures before asking again.'],
              ['429','Tenant request rate exceeded; respect retryAfter (seconds) when present, then back off.'],
              ['5xx','Provider, database or service failure. Retry with backoff and alert an operator if persistent.'],
            ].map(([status, detail]) => <div key={status} className="grid gap-1 py-3 sm:grid-cols-[6rem_1fr]"><dt><code className={codeStyle}>{status}</code></dt><dd className={muted}>{detail}</dd></div>)}</dl></div>
            <CodeBlock title="Example HTTP 429 response" label="rate limit response" snippet={JSON.stringify({ statusCode: 429, message: 'Rate limit exceeded. Try again in 30 seconds.', retryAfter: 30 }, null, 2)} />
            <p className={muted}>Validation errors may return a message array. API handlers also attach X-Request-Id and X-API-Version when the request reaches their interceptor; use the request ID in support reports, not secrets.</p>
          </>}
        </section>
      </div>
    </div>
  );
}
