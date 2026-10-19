---
'@stream-kit/pocketbase': minor
---

AI routes now share daily AI credits instead of a fixed number of action generations. Each plan gets `aiDailyCredits` (0 uses `AI_DAILY_CREDITS`, default 500), and `ai_usage` records `credits` plus a per-feature breakdown in `byFeature`. Generating an action costs 10 credits, so the default budget still allows 50 generations a day.

New routes for `app.ai`: `POST /api/ai/generate-text` (2 credits), `POST /api/ai/classify` (1 credit) and `GET /api/ai/usage`. They use `AI_FAST_MODEL` (default `claude-haiku-5-5`) with a fixed, stream-safe system prompt. `AI_ACTION_MODEL` sets the action generation model; `AI_MODEL` still works as a fallback.

Plans can turn AI off with `aiDisabled` (every AI route then returns 403), and `ai_usage.byOrigin` records which plugin spent the credits.

A busy AI service now returns 503 instead of 429 (429 only means out of credits), and a declined request returns 422.
