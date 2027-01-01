# Cloudflare Workers deployment

Render stays live while this is tested. Start on Workers Free, and move to Workers Paid ($5/month) before the first real institute. Supabase, Meta and the AI provider do not change.

## Files

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Worker name, compatibility settings, Cloudflare-only variables, cron triggers |
| `cloudflare-worker.mjs` | Entrypoint; adds the scheduled follow-up handler |
| `open-next.config.ts` | OpenNext adapter settings |

## Differences from Render

| Variable (set in `wrangler.jsonc`) | Effect |
| --- | --- |
| `CLIENT_IP_HEADER=cf-connecting-ip` | Public form rate limit uses Cloudflare's client address |
| `FOLLOW_UP_BATCH_SIZE=12` | Keeps a cron run under the free plan's 50 outgoing requests |
| `WEBSITE_DNS_PINNING=off` | Website import uses `fetch`, as Workers cannot pin DNS |

Leave these unset on Render.

## 1. First deploy (temporary address)

In Cloudflare, open **Workers & Pages → Create → Import a repository** and choose ClassPilot.

- Worker name: `kursoflow` (must match `wrangler.jsonc`)
- Branch: this branch while testing, `main` after merging
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx wrangler deploy`

**Build variables:** only `NODE_VERSION=22` is required. The app reads its `NEXT_PUBLIC_*` values at runtime when they are not set during the build. If you do set them as build variables, they are fixed into the build, so keep them identical to the Worker values and redeploy after changing them.

**Worker variables and secrets** (Settings → Variables and Secrets): the three `NEXT_PUBLIC_*` values, plus as encrypted secrets `SUPABASE_SECRET_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `META_APP_ID`, `META_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_CREDENTIALS_ENCRYPTION_KEY`, `PUBLIC_ENQUIRY_RATE_LIMIT_SECRET`, `CRON_SECRET`, and if used `META_GRAPH_API_VERSION`, `CLOUDFLARE_AI_MODEL`, `KURSOFLOW_BILLING_ADMIN_EMAILS`.

`WHATSAPP_CREDENTIALS_ENCRYPTION_KEY` must be identical to Render's, or saved WhatsApp tokens cannot be decrypted.

`NEXT_PUBLIC_APP_URL` is the `https://kursoflow.<your-subdomain>.workers.dev` address during testing. Add its `/login` and `/auth/callback` to Supabase Auth redirect URLs, keeping the existing ones.

To add them all at once, put them in a `.env.cloudflare` file (ignored by git) and run `npx wrangler@4 secret bulk .env.cloudflare --name kursoflow`, then delete the file.

## 2. Test on the temporary address

Use test records: preview and Render share the same database unless you point the preview at another Supabase project.

- [ ] Sign up, sign in, Google sign-in, sign out
- [ ] Stay signed in for more than an hour
- [ ] Each role: add and edit enquiries (see [known issues](KNOWN_ISSUES.md))
- [ ] Public enquiry form and website widget
- [ ] Upload PDF and DOCX; import a website
- [ ] AI draft
- [ ] WhatsApp connect and health check
- [ ] Billing page
- [ ] Workers logs show no "exceeded CPU" errors (1102)

Inbound WhatsApp messages keep going to Render until the Meta callback points at Cloudflare.

## 3. Cut over to flow.kurso.in

1. Add `kurso.in` to Cloudflare. Check that every DNS record was copied, especially mail (MX, TXT) and the current `flow` record.
2. Change the nameservers at your registrar and wait until the zone is active. Keep the `flow` record pointing at Render until step 4.
3. Upgrade to Workers Paid.
4. Delete the `flow` CNAME, then add `flow.kurso.in` under the Worker's **Settings → Domains & Routes → Custom Domain**. Expect a short gap while the certificate is issued.
5. Set `NEXT_PUBLIC_APP_URL=https://flow.kurso.in` in the Worker variables (and in build variables, followed by a redeploy, if you set it there).
6. Check Supabase Site URL and redirect URLs, and the Meta callback `https://flow.kurso.in/api/webhooks/whatsapp`.
7. Move the cron: disable Render's cron job, then set `"crons": ["*/5 * * * *"]` in `wrangler.jsonc` and deploy.

After step 4, Render is reachable only at its `onrender.com` address.

## Rollback

Remove the custom domain from the Worker, recreate the `flow` CNAME to Render, clear the Worker cron and re-enable Render's.

## Local preview

Put the variables in `.dev.vars` (ignored by git), export the `NEXT_PUBLIC_*` values, then run `npm run cf:preview`.
