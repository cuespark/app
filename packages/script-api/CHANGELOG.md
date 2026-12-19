# @cuespark/script-api

## 0.1.0-alpha.8

### Minor Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - **Edit with AI**: open an existing action, describe what to change and the AI plugin changes it in the open editor. Untouched triggers and handlers keep their settings, nothing is saved until you save, and **Cancel** restores the action. Costs 10 AI credits per attempt.

    - Plugins can add buttons to the action editor header with `app.actions.registerEditorAction({ id, label, icon?, isAvailable?, run })`. `run` gets the editor's form state (`getRecord()`) and can replace it (`apply(changes)`). Buttons are removed when the plugin is disabled.
    - `app.actions.openEditor(id, { changes? })` opens the editor for a stored action, optionally with replaced, unsaved content.

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `app.ai.extract()` and an **Extract** handler that pull named values out of a text.

    - `app.ai.extract({ text, fields })` returns `values` with one entry per field (`{ key, description?, type? }`, up to 20), `null` when the text doesn't say. It costs 1 AI credit and treats the text as data, so it can't steer the result.
    - The AI plugin's **Extract** handler stores each field in its own variable (for example `{title}` and `{artist}` from a song request) plus `{aiExtracted}` as JSON. It only appears on app versions that have `app.ai.extract`.

### Patch Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - One intent check for chat and voice.

    - The AI plugin's intent checks work for any text source. Its public API `intents` (`registerSource`, `register`, `unregister`, `submit`) lets other plugins add sources; out-of-credit and sign-in pauses are shared, caps stay per source. Checks stop while the AI plugin is disabled.
    - **Voice intent** now runs through the AI plugin instead of its own copy of the logic. Its trigger, conditions and settings are unchanged; it needs the AI plugin enabled.
    - **Chat message intent** skips messages from the connected Twitch bot account, so an action that replies in chat can't trigger itself.
    - Bot chat messages get `fromBot` (Twitch bot account). The Bot plugin drops its Twitch/YouTube chat subscription while disabled and restores it, including other plugins' subscriptions, when enabled again.

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add the **GitHub** plugin.

    - Connect a GitHub account with a sign-in code (device flow; no client secret in the app). Repositories of your organizations are included; the settings list each organization with its access status and a link to request or grant access when an organization restricts OAuth Apps.
    - Triggers: new commit (per branch), pull request opened, closed and merged, issue opened and closed, new comment, release published, workflow run completed, new star and new fork. Each trigger watches the repositories in its **Repository** conditions.
    - Events are checked by polling (every 60 seconds by default, 30 to 300 seconds). Checks without changes don't count against the GitHub rate limit, and polling pauses when the limit runs low.
    - Handlers: create, comment on, close and reopen issues, add and remove labels, merge pull requests and request reviewers, create releases, run and re-run workflows, and read repository info.
    - Scripts can call any GitHub REST endpoint with `app.plugins.tryGet('github')?.request(method, path, body)`.

## 0.1.0-alpha.7

### Minor Changes

- [#38](https://github.com/cuespark/app/pull/38) [`767891c`](https://github.com/cuespark/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add AI to actions and plugins, metered in daily AI credits of the Cuespark account.

    - Plugins and scripts get `app.ai`: `generateText()` writes short, stream-safe text, `classify()` picks one of up to 20 labels for a text, and `usage` / `getUsage()` / `onUsageChange()` report the credits left today. Errors carry a `code` such as `quota-exceeded` or `subscription-required`, and each plugin is limited to 60 calls a minute.
    - The AI Actions plugin is now called **AI** and adds a **Generate text** handler (output in `{aiText}` or a variable you name), a **Classify** handler (`{aiLabel}`, `{aiConfidence}`), a **Chat message intent** trigger that fires when a Twitch or YouTube chat message means what you describe, and an **AI credits** dashboard widget. All intent actions share one AI check per chat message, with cooldowns and a per-minute cap to limit the spend. Intent triggers connect on their own when the Bot plugin starts after them.
    - Plugins other than the AI plugin ask for permission the first time they use AI. The answer is stored per plugin and can be changed under **AI access** on the plugin page; denied calls reject with code `not-allowed`.
    - `subscription.aiEnabled` tells whether the account's plan includes AI; `app.ai.available` and the AI plugin respect it.
    - The **Create action with AI** page shows the shared AI credits instead of generations left.
    - The Bot plugin API gets `subscribeChatMessages(filter, handler)` for Twitch and YouTube chat through one shared subscription.

- [#38](https://github.com/cuespark/app/pull/38) [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add HTTP requests and webhooks to actions. The new **HTTP request** handler calls any URL with a method, headers and body, and exposes `httpStatus`, `httpOk`, `httpBody` and `httpHeaders` to later handlers.

    Webhooks are managed on a new **Core → Webhooks** page. Each one has a name, a path on the API server (`/webhook/<path>`), its own secret, and a response mode: answer `202` right away, or wait up to 30 seconds for a **Respond to webhook** handler. The **Webhook** trigger and the **Respond to webhook** handler both select a webhook from that list. Respond to webhook answers the request that started the action, or else the oldest request still waiting on the webhook. That way another action can send the answer. Unknown paths get `404` and wrong secrets get `401` from the server itself.

    Plugins get `app.http.request()`, which runs from the app backend so it isn't blocked by CORS. They also get `app.api.registerWebhook(path, listener, { secret })` and `app.api.getWebhookUrl(path)`.

    `InputText` from `@cuespark/ui/input` takes an `actions` prop: extra icon buttons joined to the right of the field, after the copy and show-password buttons. Those buttons now form one group with a single rounded end instead of separate rounded segments.

- [#38](https://github.com/cuespark/app/pull/38) [`767891c`](https://github.com/cuespark/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add local speech recognition and the **Voice** plugin.

    - `app.speech` runs Whisper (whisper.cpp) on the PC: it downloads the runtime and models with progress, cancel and SHA-256 verification, captures the microphone in the app backend, detects speech, and emits transcripts for continuous listening and push-to-talk. Audio never leaves the computer.
    - The new **Voice** plugin has one **Voice → Settings** page for everything (runtime and model downloads, microphone, captions, voice commands, example actions, live transcripts), plus **Voice command** (phrases, with tolerance for small recognition errors), **Voice intent** (AI, 1 credit per command) and **Speech recognized** triggers, push-to-talk by hotkey or Stream Deck, a wake word ("Kit, zet BRB aan"), and live captions with optional translation.
    - Voice commands pass the phrases of active Voice command triggers to Whisper as a hint (short commands went from 15/18 to 18/18 correct in tests) and ignore commands with low word confidence, so noise during push-to-talk doesn't start actions. `app.speech` transcripts include `confidence`, and `configure` takes a `pushToTalkPrompt`.
    - New **Captions** overlay widget for OBS, with interim and final lines, fade out and translation below or instead of the original.
    - `app.ai.translate()` and `POST /api/ai/translate` translate short text for about 1 credit per 1000 characters, so continuous captions stay affordable.
    - `app.hotkeys.register()` takes an `onRelease` option for push-to-talk, and plugin settings get a `hotkey` field type.

## 0.1.0-alpha.6

### Patch Changes

- No functional changes (version bump caused by the Changesets v3 pre-mode migration).

## 0.1.0-alpha.5

### Patch Changes

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Action editor: outline + detail panel instead of nested If cards, If handler with AND/OR condition groups (`condition-group` field, existing conditions are migrated), handler `outputs` and scope-aware `{variable}` suggestions. Adds `ConditionTreeNode`, `ConditionGroupFieldValue` and `HandlerOutputsSource` to the plugin SDK.

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI Actions plugin: describe an action in plain language and open the generated draft in the action editor. Adds `app.actions.openDraft`, `getTriggers`/`findTrigger`, `app.auth.send` and the `InputTextarea` UI component.

## 0.1.0-alpha.4

### Patch Changes

- [`0fb0f05`](https://github.com/cuespark/app/commit/0fb0f050c4418dfdd6ea5ac0e1e48b35c4ff5034) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - cloud storage sync

## 0.1.0-alpha.3

### Minor Changes

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

## 0.1.0-alpha.2

### Patch Changes

- [`57be460`](https://github.com/cuespark/app/commit/57be46079e78960c2e6e1e7e5315efdb953f4e06) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add auth and cloud features

## 0.1.0-alpha.1

### Patch Changes

- [`0f5c693`](https://github.com/cuespark/app/commit/0f5c6932777b6622cde1915fa06d045294a96ab7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - major version update, to much to describe and no need

- [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; update UI

- [`e1ba62a`](https://github.com/cuespark/app/commit/e1ba62adf13bea9c0757fe0ead16e02b52788bc0) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; add toolbar and change app design

- [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; add new rankings plugin
