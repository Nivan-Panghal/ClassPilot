// OpenNext generates this module during the Cloudflare build.
import handler from "./.open-next/worker.js";

export default {
  fetch(request, env, ctx) {
    return handler.fetch(request, env, ctx);
  },

  // Enable the */5 * * * * trigger only during the production cutover,
  // after the existing Render cron has been disabled. This avoids double runs.
  async scheduled(controller, env, ctx) {
    void controller;
    if (!env.CRON_SECRET) {
      throw new Error("CRON_SECRET is not configured for the Cloudflare Worker.");
    }

    const request = new Request("https://flow.kurso.in/api/cron/follow-ups", {
      method: "GET",
      headers: {
        authorization: `Bearer ${env.CRON_SECRET}`,
      },
    });

    const response = await handler.fetch(request, env, ctx);
    if (!response.ok) {
      throw new Error(`KursoFlow scheduled task failed with HTTP ${response.status}.`);
    }
  },
};
