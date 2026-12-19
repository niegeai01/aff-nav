import { handleApiAndGoRequest } from '../functions/_lib/handler.js';

export default {
  async fetch(request, env, ctx) {
    const res = await handleApiAndGoRequest(request, env, ctx);
    if (res) return res;

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  }
};
