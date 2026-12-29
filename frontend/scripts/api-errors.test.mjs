import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyFailure, knowledgeState } from '../src/lib/api-errors.ts';
test('distinguishes workspace enrollment from expired sessions', () => {
  const e = classifyFailure({status:403, data:{code:'WORKSPACE_ENROLLMENT_REQUIRED'}});
  assert.equal(e.kind,'enrollment'); assert.equal(e.retryable,false); assert.match(e.detail,/workspace/i);
  const s=classifyFailure({status:401,data:{message:'internal sensitive provider detail'}});
  assert.equal(s.kind,'session'); assert.equal(s.retryable,false); assert.doesNotMatch(s.detail,/sensitive provider detail/);
});
test('only confirmed zero documents means empty knowledge base', () => {
  assert.equal(knowledgeState(undefined),'unknown');
  assert.equal(knowledgeState({totalDocs:0,readyDocs:0}),'no-documents');
  assert.equal(knowledgeState({totalDocs:2,readyDocs:0}),'not-ready');
  assert.equal(knowledgeState({totalDocs:2,readyDocs:1}),'ready');
  const n=classifyFailure({status:422,data:{code:'NO_DOCUMENTS'}});
  assert.equal(n.kind,'no-documents'); assert.equal(n.retryable,false); assert.match(n.detail,/upload/i);
  assert.equal(classifyFailure({status:422,data:{code:'NO_READY_DOCUMENTS'}}).kind,'not-ready');
});
test('network, rate-limit and service failures have distinct safe actions', () => {
  assert.equal(classifyFailure({}).kind,'network'); assert.equal(classifyFailure({status:429}).kind,'rate-limit');
  assert.equal(classifyFailure({status:503}).kind,'service'); assert.equal(classifyFailure({status:403,data:{code:'UNTRUSTED'}}).kind,'forbidden');
});