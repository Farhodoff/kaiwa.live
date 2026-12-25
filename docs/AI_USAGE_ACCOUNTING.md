# AI usage accounting (observability only)

This feature records provider-reported chat token usage. It **does not enforce** daily/monthly budget limits. Current implementation covers Azure OpenAI chat (including DeepSeek fallback), DeepSeek gateway, flashcard generation, IELTS evaluation, and sakubun evaluation.

## Configure

1. Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel. Missing Redis means accounting logs only, with no persistent totals. The production rate limiter also needs these credentials.
2. Set prices **from your actual provider bill/contract**, not from guessed public rates. All values are **USD per 1,000,000 tokens**.

| Variable | Meaning |
| --- | --- |
| `AI_PRICE_AZURE_INPUT_USD_PER_1M` | Azure deployment uncached input |
| `AI_PRICE_AZURE_OUTPUT_USD_PER_1M` | Azure deployment output |
| `AI_PRICE_AZURE_CACHED_INPUT_USD_PER_1M` | Azure cached input |
| `AI_PRICE_DEEPSEEK_INPUT_USD_PER_1M` | DeepSeek Chat uncached input |
| `AI_PRICE_DEEPSEEK_OUTPUT_USD_PER_1M` | DeepSeek Chat output |
| `AI_PRICE_DEEPSEEK_CACHED_INPUT_USD_PER_1M` | DeepSeek Chat cached input |
| `AI_PRICE_DEEPSEEK_REASONER_INPUT_USD_PER_1M` | DeepSeek Reasoner uncached input |
| `AI_PRICE_DEEPSEEK_REASONER_OUTPUT_USD_PER_1M` | DeepSeek Reasoner output |
| `AI_PRICE_DEEPSEEK_REASONER_CACHED_INPUT_USD_PER_1M` | DeepSeek Reasoner cached input |

No cost is calculated when the required price variables are missing: `costIsComplete=false`. Token counts are still recorded when the provider supplies them. Responses without provider usage increment `missingUsageRequests` instead, and mark the summary incomplete. **Do not interpret `knownCostUsd` as your entire bill unless `costIsComplete=true`.**

## Admin reporting

A verified admin or superadmin (checked against Supabase `profiles.role` by the service-role client) can request:

`GET /api/admin/ai-usage` with an authorized user's Bearer JWT.

The JSON result returns UTC day/month global and per-provider counters, missing-usage request counts, **incomplete-stream request counts**, cached and other token counts, known USD cost, and whether all requests could be priced. User-specific counters exist in Redis but this endpoint does not expose individual users.

## Important limitations

- Metrics are based on provider-reported `usage` fields, **not estimates**; an upstream call that omits usage is logged as missing. Some proxies/stream implementations omit the final usage event even when `stream_options.include_usage` is requested.
- Incomplete streams are counted separately as `incompleteStreamRequests` and invalidate `costIsComplete`. Provider-side failed responses, unknown prices and Redis outages can also make totals incomplete. Redis writes are best-effort and do not block successful user requests; reconcile with Azure Cost Management and DeepSeek billing periodically.
- Usage records count actual completion tokens, which may include hidden reasoning tokens within completion usage. They do not read prompts or completion content.
- Azure Speech-to-Text and Neural TTS are **not charged in chat tokens**; audio duration and synthesized-character billing require separate telemetry (tracked in issue #255). Issuing a Speech token is not the same as paid Speech usage.
- Azure deployment-specific pricing is currently one configured rate pair; if multiple differently priced deployments are routed through the same gateway, split by deployment before using dollar summaries.
- Current counters use integer micro-USD increments per request, so tiny requests may round and create small discrepancies. Provider invoice is authoritative.
- All dates are UTC. This feature starts counting only after deployment; it does not backfill earlier usage.
- Running `node --test tests/ai-usage.node.mjs` checks normalization, SSE chunking, price nullability, Redis counter paths, and Redis outage behavior.
