# @stream-kit/pocketbase

## 0.2.0-alpha.11

### Minor Changes

- [#38](https://github.com/stream-kit-app/app/pull/38) [`767891c`](https://github.com/stream-kit-app/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI routes now share daily AI credits instead of a fixed number of action generations. Each plan gets `aiDailyCredits` (0 uses `AI_DAILY_CREDITS`, default 500), and `ai_usage` records `credits` plus a per-feature breakdown in `byFeature`. Generating an action costs 10 credits, so the default budget still allows 50 generations a day.

    New routes for `app.ai`: `POST /api/ai/generate-text` (2 credits), `POST /api/ai/classify` (1 credit) and `GET /api/ai/usage`. They use `AI_FAST_MODEL` (default `claude-haiku-5-5`) with a fixed, stream-safe system prompt. `AI_ACTION_MODEL` sets the action generation model; `AI_MODEL` still works as a fallback.

    Plans can turn AI off with `aiDisabled` (every AI route then returns 403), and `ai_usage.byOrigin` records which plugin spent the credits.

    A busy AI service now returns 503 instead of 429 (429 only means out of credits), and a declined request returns 422.

- [#38](https://github.com/stream-kit-app/app/pull/38) [`767891c`](https://github.com/stream-kit-app/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add local speech recognition and the **Voice** plugin.

    - `app.speech` runs Whisper (whisper.cpp) on the PC: it downloads the runtime and models with progress, cancel and SHA-256 verification, captures the microphone in the app backend, detects speech, and emits transcripts for continuous listening and push-to-talk. Audio never leaves the computer.
    - The new **Voice** plugin has one **Voice → Settings** page for everything (runtime and model downloads, microphone, captions, voice commands, example actions, live transcripts), plus **Voice command** (phrases, with tolerance for small recognition errors), **Voice intent** (AI, 1 credit per command) and **Speech recognized** triggers, push-to-talk by hotkey or Stream Deck, a wake word ("Kit, zet BRB aan"), and live captions with optional translation.
    - Voice commands pass the phrases of active Voice command triggers to Whisper as a hint (short commands went from 15/18 to 18/18 correct in tests) and ignore commands with low word confidence, so noise during push-to-talk doesn't start actions. `app.speech` transcripts include `confidence`, and `configure` takes a `pushToTalkPrompt`.
    - New **Captions** overlay widget for OBS, with interim and final lines, fade out and translation below or instead of the original.
    - `app.ai.translate()` and `POST /api/ai/translate` translate short text for about 1 credit per 1000 characters, so continuous captions stay affordable.
    - `app.hotkeys.register()` takes an `onRelease` option for push-to-talk, and plugin settings get a `hotkey` field type.

## 0.2.0-alpha.10

### Patch Changes

- [#25](https://github.com/stream-kit-app/app/pull/25) [`8fa8469`](https://github.com/stream-kit-app/app/commit/8fa84697db3886b79d010bb7c614ce659e533f77) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Reserve AI action usage before calling Anthropic so parallel requests can't exceed the daily limit.

- [#25](https://github.com/stream-kit-app/app/pull/25) [`f3c43dd`](https://github.com/stream-kit-app/app/commit/f3c43ddc1c1119266f18b60d2b36ab90fefa5def) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Published cloud overlays can no longer be listed by anyone, and anonymous viewers can no longer send messages to the streamer's app through the overlay relay.

- [#25](https://github.com/stream-kit-app/app/pull/25) [`5ecd3f3`](https://github.com/stream-kit-app/app/commit/5ecd3f3e42373b1d32cfc9161f74ee0c07c2f82d) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Cancel subscriptions through a server route that sets the grace end date, so clients can no longer choose their own `endsAt`.

## 0.2.0-alpha.9

### Patch Changes

- No functional changes (version bump caused by the Changesets v3 pre-mode migration).

## 0.2.0-alpha.8

### Patch Changes

- [`f8b2ac9`](https://github.com/stream-kit-app/app/commit/f8b2ac9434fa2d67627e74683ce6d032f8a68a33) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Docker image creates or updates the superuser on start from `PB_ADMIN_EMAIL` and `PB_ADMIN_PASSWORD`.

## 0.2.0-alpha.7

### Minor Changes

- [`420bdcd`](https://github.com/stream-kit-app/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI action generator route (`POST /api/ai/generate-action`) and `ai_usage` collection

## 0.2.0-alpha.6

### Patch Changes

- [`7856ba3`](https://github.com/stream-kit-app/app/commit/7856ba3105cc895a412c2792fe5104aeb47cbc88) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Raise published overlay bundle size limit from 25MB to 100MB, and allow non-UUID local overlay ids (slugs) on `user_overlays.overlayId`.

## 0.2.0-alpha.5

### Patch Changes

- [`89ac6b2`](https://github.com/stream-kit-app/app/commit/89ac6b2a31e3db09db2ab5d2d838c47ea691d887) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Fix cloud file uploads rejecting signed-in users: move auth, ownership, metadata, and quota checks from `onRecordCreate` (no request auth) to `onRecordCreateRequest`.

## 0.2.0-alpha.4

### Minor Changes

- [`ee186f9`](https://github.com/stream-kit-app/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Multi-PC Pro cloud sync: generic ConfigSync adapters, `app.records` / `user_plugin_records`, overlay project + dashboard sync, settings account/device split, and restore flow.

- [`ee186f9`](https://github.com/stream-kit-app/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

### Patch Changes

- [`fd9558d`](https://github.com/stream-kit-app/app/commit/fd9558d95834c054a5a50733f09c2149970ddbcd) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `revision` to user config sync collections; protect `user_files` and tighten mime allowlist.

- [`fd9558d`](https://github.com/stream-kit-app/app/commit/fd9558d95834c054a5a50733f09c2149970ddbcd) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Fix `ReferenceError` in PocketBase hooks: handlers run in isolated runtimes, so entitlement, `user_files`, and plugin rating helpers now live in `pb_hooks/shared/*` and are loaded with `require()` inside each handler.

- [`fd9558d`](https://github.com/stream-kit-app/app/commit/fd9558d95834c054a5a50733f09c2149970ddbcd) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `user_overlays` for cloud-hosted overlay browser sources (published dist zip + config).

## 0.1.1-alpha.3

### Patch Changes

- [`82a8d3d`](https://github.com/stream-kit-app/app/commit/82a8d3dbecfa10d6435b08c329ba0f0b366840e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; null error in pocketbase

## 0.1.1-alpha.2

### Patch Changes

- [`cec0d23`](https://github.com/stream-kit-app/app/commit/cec0d23142fb02df941a320f839a026be5fa8721) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; null error in pocketbase

## 0.1.1-alpha.1

### Patch Changes

- [`d41000c`](https://github.com/stream-kit-app/app/commit/d41000c599cf167404047a1afdf97e5d473a07a9) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; null error in pocketbase

## 0.1.1-alpha.0

### Patch Changes

- [`e8c9c30`](https://github.com/stream-kit-app/app/commit/e8c9c302552a67e5014450a9ddf907b9cf471d64) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; add type generator to dockerignore

- [`57be460`](https://github.com/stream-kit-app/app/commit/57be46079e78960c2e6e1e7e5315efdb953f4e06) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add auth and cloud features
