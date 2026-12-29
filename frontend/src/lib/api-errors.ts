type FailureKind = 'enrollment' | 'session' | 'forbidden' | 'no-documents' | 'not-ready' | 'rate-limit' | 'network' | 'service' | 'request';
export type ApiFailure = {kind: FailureKind; title: string; detail: string; retryable: boolean; documents?: boolean};
type Input = {status?: number; data?: unknown};
export function classifyFailure({status,data}: Input): ApiFailure {
  const code = data && typeof data === 'object' && 'code' in data ? data.code : undefined;
  if (status === 403 && code === 'WORKSPACE_ENROLLMENT_REQUIRED') return {kind:'enrollment',title:'Workspace access pending',detail:'You are signed in, but your account has not been assigned to a Méridas workspace. Ask your workspace administrator to grant access before using analytics, chat or sources.',retryable:false};
  if (status === 401) return {kind:'session',title:'Session not authenticated',detail:'Your session could not be verified. Sign out and sign back in to refresh your session.',retryable:false};
  if (status === 403) return {kind:'forbidden',title:'Access restricted',detail:'Your current account does not have permission for this action. Contact your workspace administrator.',retryable:false};
  if (code === 'NO_DOCUMENTS') return {kind:'no-documents',title:'No documents uploaded',detail:'Upload your first policy, procedure or reference document to the Knowledge Vault to begin.',retryable:false,documents:true};
  if (code === 'NO_READY_DOCUMENTS') return {kind:'not-ready',title:'Sources are not ready',detail:'Your documents have not finished indexing, or ingestion failed. Open the Knowledge Vault to check their status.',retryable:false,documents:true};
  if (status === 429 || code === 'AI_RATE_LIMIT') return {kind:'rate-limit',title:'Request limit reached',detail:'The assistant has reached its request limit. Wait briefly before retrying your inquiry.',retryable:true};
  if (!status) return {kind:'network',title:'Unable to connect',detail:'The browser could not reach Méridas. Check your connection, then retry the request.',retryable:true};
  if (status >= 500 || code === 'AI_PROVIDER_UNAVAILABLE' || code === 'STREAM_INTERRUPTED') return {kind:'service',title:'Service temporarily unavailable',detail:'Méridas received your request but could not complete it. Your files are not necessarily missing. Retry; contact support if it continues.',retryable:true};
  return {kind:'request',title:'Request could not be completed',detail:'Check the inquiry or selected item before trying again.',retryable:true};
}
export function apiFailure(error: unknown): ApiFailure {
  const e = error as {response?: {status?: number;data?:unknown}};
  return classifyFailure({status:e?.response?.status,data:e?.response?.data});
}
export function knowledgeState(data?: {totalDocs?: number; readyDocs?: number} | null) {
  if (typeof data?.totalDocs !== 'number' || typeof data?.readyDocs !== 'number') return 'unknown';
  if (data.totalDocs === 0) return 'no-documents';
  return data.readyDocs === 0 ? 'not-ready' : 'ready';
}