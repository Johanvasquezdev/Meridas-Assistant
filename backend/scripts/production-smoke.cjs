// Local-only smoke: refuses to run against any non-loopback target.
const { PrismaClient } = require('@prisma/client');
const { createHash, randomBytes } = require('crypto');
const { spawn } = require('child_process');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const port = 43189;
const base = 'http://127.0.0.1:' + port;
const database = new URL(process.env.DATABASE_URL || 'http://invalid');
if (database.hostname !== '127.0.0.1' || database.port !== '55489' || database.username !== 'meridas_test') {
  throw new Error('Only the dedicated disposable meridas_test database on localhost:55489 is allowed');
}
const db = new PrismaClient();
const app = spawn(process.execPath, ['dist/src/main.js'], {
  cwd: __dirname + '/..',
  env: {PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV:'production', PORT:String(port), FRONTEND_URL:'https://app.example.test', CLERK_SECRET_KEY:'synthetic', JWT_SECRET:'synthetic', GEMINI_API_KEY:'synthetic', DATABASE_URL:process.env.DATABASE_URL},
  stdio: 'inherit',
});
const tenants=[];
async function run() {
  let ready=false;
  for(let retry=0;retry<40;retry++){
    if(app.exitCode!==null) throw Error('Backend exited before readiness');
    try{if((await fetch(base+'/health')).status===200){ready=true;break}}catch{}
    await new Promise(r=>setTimeout(r,1000));
  }
  assert.ok(ready,'Backend readiness timeout');
  const a=randomBytes(32).toString('hex'), b=randomBytes(32).toString('hex');
  const hash=k=>createHash('sha256').update(k).digest('hex');
  for(const [key,title] of [[a,'SYNTHETIC A'],[b,'SYNTHETIC B']]){
    const t=await db.tenant.create({data:{name:title,apiKeyHash:hash(key)}});
    tenants.push(t.id);
    await db.document.create({data:{tenantId:t.id,content:'synthetic content',title}});
  }
  assert.equal((await fetch(base+'/api/v1/documents')).status,401);
  for(const [key,title] of [[a,'SYNTHETIC A'],[b,'SYNTHETIC B']]){
    const r=await fetch(base+'/api/v1/documents',{headers:{'x-api-key':key}});
    assert.equal(r.status,200);
    const data=await r.json();assert.equal(data.total,1);assert.equal(data.documents[0].title,title);
  }
  const good=await fetch(base+'/health',{headers:{Origin:'https://app.example.test'}});
  assert.equal(good.headers.get('access-control-allow-origin'),'https://app.example.test');
  const bad=await fetch(base+'/health',{headers:{Origin:'https://untrusted.example.test'}});
  assert.equal(bad.headers.get('access-control-allow-origin'),null);
  for(const route of ['/auth/webhooks/clerk','/notifications/test-email']){
    assert.equal((await fetch(base+route,{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404);
  }
  console.log('PASS: real HTTP readiness, unauthorized rejection, 2-tenant isolation, exact CORS and disabled outbound routes');
}
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{
  app.kill();
  if(app.exitCode===null) await once(app,'exit');
  await db.apiRequest.deleteMany({where:{tenantId:{in:tenants}}});
  await db.document.deleteMany({where:{tenantId:{in:tenants}}});
  await db.tenant.deleteMany({where:{id:{in:tenants}}});
  await db.$disconnect();
});
