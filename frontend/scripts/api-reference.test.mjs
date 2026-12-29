import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { apiBaseUrl, endpoints, requestExample, widgetBrowserExample, widgetServerExample, widgetEnvironment } from '../src/lib/api-reference.ts';

test('endpoint examples use configured base URL, correct key header and actual methods', async () => {
  assert.equal(apiBaseUrl('https://api.example.test/api/v1/'), 'https://api.example.test');
  assert.equal(endpoints.length, 6);
  assert.equal(endpoints.find(e => e.id === 'chat').status, 201);
  assert.equal(endpoints.find(e => e.id === 'summary').requestPath.split('/').at(-1), 'summary');
  const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
  for (const endpoint of endpoints) {
    for (const lang of ['curl','ts','py']) {
      const snippet = requestExample('https://api.example.test/', endpoint, lang);
      assert.match(snippet, /https:\/\/api\.example\.test\/api\/v1\//);
      assert.match(snippet, /x-api-key/);
      assert.doesNotMatch(snippet, /YOUR_SERVER_SIDE_API_KEY|Authorization: Bearer|Browser Fetch/);
      if (lang === 'ts') {
        const captured = [];
        const execute = new AsyncFunction('fetch','process','console',snippet);
        await execute(async (url, opts) => { captured.push([url,opts]); return { ok:true, json:async()=>endpoint.response }; }, { env: { MERIDAS_API_KEY:'synthetic' } }, { log(){} });
        assert.equal(captured[0][1].method, endpoint.method);
        assert.equal(captured[0][1].headers['x-api-key'],'synthetic');
        if(endpoint.body) assert.deepEqual(JSON.parse(captured[0][1].body),endpoint.body); else assert.equal(captured[0][1].body,undefined);
      }
      if (lang === 'curl' && spawnSync('bash',['--version']).status === 0) assert.equal(spawnSync('bash',['-n'],{input:snippet}).status,0);
      if (lang === 'py' && spawnSync('python3',['--version']).status === 0) assert.equal(spawnSync('python3',['-c','import ast,sys; ast.parse(sys.stdin.read())'],{input:snippet}).status,0);
    }
  }
});

test('browser widget never includes the API key, a caller-selected tenant or session ID, or HTML insertion', () => {
  assert.doesNotMatch(widgetBrowserExample,/x-api-key|MERIDAS_API_KEY|innerHTML|conversationId|tenantId/);
  assert.match(widgetBrowserExample,/fetch\("\/api\/meridas-widget"/);
  assert.match(widgetBrowserExample,/textContent/);
  assert.match(widgetEnvironment('https://api.example.test'), /MERIDAS_BASE_URL=https:\/\/api\.example\.test/);
  const script = widgetBrowserExample.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(()=>new Function(script));
});

test('host proxy refuses unauthorized users and origin, limits input, and never forwards arbitrary IDs', async () => {
  const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
  const code = widgetServerExample.replace('import { auth } from "@clerk/nextjs/server";','').replace('export const runtime','const runtime').replace('export async function POST','async function POST') + '\nreturn POST;';
  const env = { MERIDAS_API_KEY:'synthetic-secret', MERIDAS_WIDGET_ORIGIN:'https://portal.example.test', MERIDAS_WIDGET_ORG_ID:'org_test', MERIDAS_BASE_URL:'https://api.example.test' };
  let session = {userId:null,orgId:null};
  let calls=[];
  let upstreamStatus=201;
  let upstreamCode;
  const mockFetch = async (url, opts) => {
    calls.push({url:String(url),opts});
    return new Response(JSON.stringify(upstreamStatus === 201 ? {answer:'Use approved policy',decisionState:'SUPPORTED',sources:[{documentTitle:'Policy',excerpt:'not forwarded'}],conversationId:'private-id'} : {retryAfter:7,error:'private detail',code:upstreamCode}),{status:upstreamStatus});
  };
  const POST = await new AsyncFunction('auth','fetch','process',code)(async()=>session,mockFetch,{env});
  function request(body,origin='https://portal.example.test',type='application/json'){
    return new Request('https://portal.example.test/api/meridas-widget',{method:'POST',headers:{origin,'content-type':type},body});
  }
  assert.equal((await POST(request('{"message":"hello"}'))).status,401);
  session={userId:'user_test',orgId:'org_other'};
  assert.equal((await POST(request('{"message":"hello"}'))).status,403);
  session={userId:'user_test',orgId:'org_test'};
  assert.equal((await POST(request('{"message":"hello"}','https://other.example.test'))).status,403);
  assert.equal((await POST(request('hello','https://portal.example.test','text/plain'))).status,415);
  assert.equal((await POST(request('not JSON'))).status,400);
  assert.equal((await POST(request(JSON.stringify({ message:'x'.repeat(5000) })))).status,413);
  assert.equal((await POST(request(JSON.stringify({ message:'x'.repeat(1001) })))).status,400);
  assert.equal(calls.length,0);
  const result=await POST(request(JSON.stringify({message:' hello ',tenantId:'unknown',conversationId:'unknown'})));
  assert.equal(result.status,200);
  assert.equal(result.headers.get('cache-control'),'no-store');
  assert.deepEqual(await result.json(),{answer:'Use approved policy',decisionState:'SUPPORTED',sources:[{documentTitle:'Policy'}]});
  assert.equal(calls[0].url,'https://api.example.test/api/v1/chat');
  assert.equal(calls[0].opts.headers['x-api-key'],'synthetic-secret');
  assert.equal(calls[0].opts.redirect,'error');
  assert.deepEqual(JSON.parse(calls[0].opts.body),{message:'hello',mode:'answer'});
  upstreamStatus=422; upstreamCode='NO_DOCUMENTS';
  const empty=await POST(request('{"message":"hello"}'));
  assert.equal(empty.status,422);
  assert.deepEqual(await empty.json(),{error:'Upload approved source documents before asking'});
  upstreamCode='NO_READY_DOCUMENTS';
  const pending=await POST(request('{"message":"hello"}'));
  assert.equal(pending.status,422);
  assert.deepEqual(await pending.json(),{error:'Sources are still indexing or need attention'});
  upstreamStatus=429;
  const limited=await POST(request('{"message":"hello"}'));
  assert.equal(limited.status,429);
  assert.deepEqual(await limited.json(),{error:'Rate limited',retryAfter:7});
});
