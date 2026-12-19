import { handleApiAndGoRequest } from '../_lib/handler.js';

export async function onRequest(context) {
  const res = await handleApiAndGoRequest(context.request, context.env, context);
  if (res) return res;
  return new Response(JSON.stringify({ ok: false, error: 'API Not Found' }), {
    status: 404,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
