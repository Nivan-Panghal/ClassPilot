# AI architecture

## Provider

`src/lib/ai/provider.ts` defines a `TextGenerationProvider` interface with one implementation, Cloudflare Workers AI (`AI_PROVIDER=cloudflare`). It needs `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`; `CLOUDFLARE_AI_MODEL` defaults to `@cf/meta/llama-3.1-8b-instruct-fast`. Requests time out after 30 seconds, are retried once on network errors and retryable statuses, and are capped at 800 output tokens.

## Where AI is used

| Use | Input | Output |
| --- | --- | --- |
| Reply draft (Messages) | Institute profile, up to 40 courses, up to 30 enabled answers, enquiry program and admissions details, last 10 messages | Draft reply and suggested qualification fields, validated as JSON. Nothing is sent or saved automatically |
| Knowledge import | First 45,000 characters of a website or document | Up to 40 pending question and answer entries |

Source and conversation text are treated in the prompts as untrusted data.

## Where it is not used

The Assistant page and **Suggest from FAQs** are keyword matchers (`src/lib/domain.ts`, `src/lib/reply-suggestions.ts`).

## Not implemented

Embeddings or vector retrieval, automatic replies, conversation summaries, and per-institute usage quotas or rate limits.
