# AI usage accounting (observability only)

This feature records provider-reported chat token usage and Azure Speech telemetry. It **does not enforce** daily/monthly budget limits.

Covered chat paths: Azure OpenAI chat (including DeepSeek fallback), DeepSeek gateway, flashcard generation, IELTS evaluation, and sakubun evaluation.

Covered speech paths: Azure Neural TTS characters from `/api/tts`, Azure Speech-to-Text session audio from `/api/speech-usage`, and non-billable Speech STS token issuance from `/api/speech-token`. Google TTS fallback is counted as non-billable volume only.

## Configure

1. Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel. Missing Redis means accounting logs only, with no persistent totals. The production rate limiter also needs these credentials.
2. Set prices **from your actual provider bill/contract**, not from guessed public rates.

### Chat token prices (USD per 1,000,000 tokens)

| Variable                                              | Meaning                                              |
| ----------------------------------------------------- | ---------------------------------------------------- |
| `AI_PRICE_AZURE_INPUT_USD_PER_1M`                     | Default Azure deployment uncached input              |
| `AI_PRICE_AZURE_OUTPUT_USD_PER_1M`                    | Default Azure deployment output                      |
| `AI_PRICE_AZURE_CACHED_INPUT_USD_PER_1M`              | Default Azure cached input                           |
| `AI_PRICE_AZURE_<DEPLOYMENT>_INPUT_USD_PER_1M`        | Optional override for one Azure deployment name      |
| `AI_PRICE_AZURE_<DEPLOYMENT>_OUTPUT_USD_PER_1M`       | Optional override for that deployment's output       |
| `AI_PRICE_AZURE_<DEPLOYMENT>_CACHED_INPUT_USD_PER_1M` | Optional override for that deployment's cached input |
| `AI_PRICE_DEEPSEEK_INPUT_USD_PER_1M`                  | DeepSeek Chat uncached input                         |
| `AI_PRICE_DEEPSEEK_OUTPUT_USD_PER_1M`                 | DeepSeek Chat output                                 |
| `AI_PRICE_DEEPSEEK_CACHED_INPUT_USD_PER_1M`           | DeepSeek Chat cached input                           |
| `AI_PRICE_DEEPSEEK_REASONER_INPUT_USD_PER_1M`         | DeepSeek Reasoner uncached input                     |
| `AI_PRICE_DEEPSEEK_REASONER_OUTPUT_USD_PER_1M`        | DeepSeek Reasoner output                             |
| `AI_PRICE_DEEPSEEK_REASONER_CACHED_INPUT_USD_PER_1M`  | DeepSeek Reasoner cached input                       |

Deployment names are uppercased and non-alphanumerics become `_` (`kaiwa-coach` → `AI_PRICE_AZURE_KAIWA_COACH_INPUT_USD_PER_1M`). A deployment-specific rate wins over the generic Azure pair. DeepSeek Reasoner does **not** inherit Chat prices.

### Azure Speech prices

| Variable                                     | Meaning                                         |
| -------------------------------------------- | ----------------------------------------------- |
| `AI_PRICE_AZURE_TTS_NEURAL_USD_PER_1M_CHARS` | Neural TTS, USD per 1,000,000 spoken characters |
| `AI_PRICE_AZURE_STT_USD_PER_HOUR`            | Speech-to-Text, USD per audio hour              |

No cost is calculated when the required price variables are missing: `costIsComplete=false`. Token counts, TTS characters and STT audio milliseconds are still recorded when available. Responses without provider usage increment `missingUsageRequests` and mark the summary incomplete. **Do not interpret `knownCostUsd` as your entire bill unless `costIsComplete=true`.**

Issuing `/api/speech-token` is **not** billed Speech usage. Those requests increment `speechTokenRequests` and `nonBillableRequests` only.

## Admin reporting

A verified admin or superadmin (checked against Supabase `profiles.role` by the service-role client) can request:

`GET /api/admin/ai-usage` with an authorized user's Bearer JWT.

The JSON result returns UTC day/month global and per-provider counters for chat (`azure`, `deepseek`) and speech (`azure_tts`, `azure_stt`, `azure_speech_token`, `google_tts`). User-specific counters exist in Redis but this endpoint does not expose individual users.

## Speech session reporting

Successful Azure Neural TTS records spoken-text Unicode characters (SSML wrapper tags are excluded). Client recognizers POST `{ kind: "stt", audioMs, outcome, sessionId }` to `/api/speech-usage` after `completed`, `shutdown`, `retry`, or `error`. Duplicate `sessionId` values are ignored via an Upstash `SET NX` key so stop+close does not double-count.

STT audio milliseconds are wall-clock time from recognizer start to stop/close/cancel. That is not Azure's billed audio-hour meter; the invoice remains authoritative.

## Important limitations

- Chat metrics are based on provider-reported `usage` fields, **not estimates**; an upstream call that omits usage is logged as missing. Some proxies/stream implementations omit the final usage event even when `stream_options.include_usage` is requested.
- Incomplete streams are counted separately as `incompleteStreamRequests` and invalidate `costIsComplete`. Incomplete STT sessions (`shutdown`, `retry`, `error`) invalidate `costIsComplete` the same way.
- Provider-side failed responses, unknown prices and Redis outages can also make totals incomplete. Redis writes are best-effort and do not block successful user requests; reconcile with Azure Cost Management and DeepSeek billing periodically.
- Usage records count actual completion tokens, which may include hidden reasoning tokens within completion usage. They do not read prompts or completion content.
- Current counters use integer micro-USD increments per request, so tiny requests may round and create small discrepancies. Provider invoice is authoritative.
- All dates are UTC. This feature starts counting only after deployment; it does not backfill earlier usage.
- Running `node --test tests/ai-usage.node.mjs` checks normalization, SSE chunking, model-specific prices, speech costs, Redis counter paths, Upstash pipeline validation, and Redis outage behavior.
