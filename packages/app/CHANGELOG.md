# @cuespark/app

## 0.1.0-alpha.29

### Patch Changes

- [`7091238`](https://github.com/cuespark/app/commit/70912381a6835c37e2e1631bf3d35bf3f8df6c8c) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Fix official plugins still missing after a fresh install: the app wasn't allowed to run the command that installs them.

- [`cacb12e`](https://github.com/cuespark/app/commit/cacb12ead2518670117c255bae65fa4fbb665878) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Fix the Bot plugin failing to load with `Failed to resolve module specifier "@cuespark/ui/monaco"`: the plugin host now provides `@cuespark/ui/monaco`.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.14

## 0.1.0-alpha.28

### Patch Changes

- [`0534578`](https://github.com/cuespark/app/commit/053457856b68ed4c5ea67488524f5be42c477eb0) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Official plugins that ship with the app are now enabled by default, so a fresh install shows Twitch, YouTube, OBS and the rest right away. Turning one off is remembered. If a bundled plugin can't be installed, Cuespark now shows why instead of failing silently.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.14

## 0.1.0-alpha.27

### Minor Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - **Edit with AI**: open an existing action, describe what to change and the AI plugin changes it in the open editor. Untouched triggers and handlers keep their settings, nothing is saved until you save, and **Cancel** restores the action. Costs 10 AI credits per attempt.

    - Plugins can add buttons to the action editor header with `app.actions.registerEditorAction({ id, label, icon?, isAvailable?, run })`. `run` gets the editor's form state (`getRecord()`) and can replace it (`apply(changes)`). Buttons are removed when the plugin is disabled.
    - `app.actions.openEditor(id, { changes? })` opens the editor for a stored action, optionally with replaced, unsaved content.

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `app.ai.extract()` and an **Extract** handler that pull named values out of a text.

    - `app.ai.extract({ text, fields })` returns `values` with one entry per field (`{ key, description?, type? }`, up to 20), `null` when the text doesn't say. It costs 1 AI credit and treats the text as data, so it can't steer the result.
    - The AI plugin's **Extract** handler stores each field in its own variable (for example `{title}` and `{artist}` from a song request) plus `{aiExtracted}` as JSON. It only appears on app versions that have `app.ai.extract`.

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - **Run script** gets a **Generate with AI** button: describe the script in plain language, or what to change in the current one, and AI writes the TypeScript with the same types as the editor. The result is type-checked, gets one repair round when it has errors, and replaces the field (Ctrl+Z restores it). Costs 10 AI credits per attempt.

    `@cuespark/ui/monaco` adds `getTypescriptDiagnostics(source, { extraLibs, modelUri })` to type-check TypeScript without an open editor.

### Patch Changes

- [`4f586f2`](https://github.com/cuespark/app/commit/4f586f271d5d0ddf981e954e31c7e898e16f463c) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - All official plugins now ship with the app and are installed on first start, so a fresh install no longer has an empty Plugins page. A newer bundled version upgrades the installed plugin on startup, and official plugins you remove stay removed.
- Updated dependencies [[`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a), [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a), [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a), [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a), [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a)]:
    - @cuespark/plugin@0.2.0-alpha.14
    - @cuespark/script-api@0.1.0-alpha.8
    - @cuespark/ui@0.2.0-alpha.14
    - @cuespark/core@0.2.0-alpha.11

## 0.1.0-alpha.26

### Patch Changes

- [#40](https://github.com/cuespark/app/pull/40) [`c265c0f`](https://github.com/cuespark/app/commit/c265c0f36e975dfd6b8d2aa9846741b75c18acc6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Plugin updates now respect `cuesparkVersion`. The update check skips a release that needs a newer Cuespark instead of offering one that fails to load (for example `Failed to resolve module specifier "@cuespark/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Cuespark `0.1.0-alpha.25` or newer.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.13

## 0.1.0-alpha.25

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

### Patch Changes

- [#38](https://github.com/cuespark/app/pull/38) [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `@cuespark/ui/pagination` for long lists: `Pagination` renders previous/next and page-number controls, and `Paginator` splits a reactive list into pages on the client. The ElevenLabs voices page uses it to show 50 voices per page instead of rendering every voice at once, so accounts with thousands of voices stay responsive. Search and the All/My voices filter still cover the whole list.
- Updated dependencies [[`767891c`](https://github.com/cuespark/app/commit/767891cf369b95753877df653ac107203e52e2dc), [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7), [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7), [`767891c`](https://github.com/cuespark/app/commit/767891cf369b95753877df653ac107203e52e2dc)]:
    - @cuespark/plugin@0.2.0-alpha.13
    - @cuespark/script-api@0.1.0-alpha.7
    - @cuespark/ui@0.2.0-alpha.13
    - @cuespark/core@0.2.0-alpha.11

## 0.1.0-alpha.24

### Patch Changes

- [`f12ff7e`](https://github.com/cuespark/app/commit/f12ff7eba2bfb6d504d15703ecaa044dfd304e3a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Back up cloned ElevenLabs voices on this device and restore them automatically when the API key changes to another account. Voices cloned in Cuespark are saved with their samples; existing clones get a **Back up** button. Restored voices keep their tuning, and the default voice and Speak Text actions move to the new voice id. Plugins that update a user's action no longer take over its ownership.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.12

## 0.1.0-alpha.23

### Patch Changes

- [#32](https://github.com/cuespark/app/pull/32) [`40e5ed3`](https://github.com/cuespark/app/commit/40e5ed34b46c83b3b88cd54d0dcb855ba789f80b) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Installing an app update now shows download progress and when it is installing, instead of appearing to do nothing until the app restarts.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.12

## 0.1.0-alpha.22

### Patch Changes

- [#28](https://github.com/cuespark/app/pull/28) [`70403e0`](https://github.com/cuespark/app/commit/70403e058ed4fabbd1724b72fcf10fc8e13cb775) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Recover from database migrations that were interrupted by a crash or close (previously actions could disappear), and repair rows without a sync id that caused actions to duplicate on every cloud sync.

- [#28](https://github.com/cuespark/app/pull/28) [`7875e31`](https://github.com/cuespark/app/commit/7875e31c5149699dd9abe8b17355a2e1e0a9ca2b) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Deleted actions no longer come back after a crash, a failed or interrupted plugin update no longer removes the installed plugin, and an update that fails to load keeps the plugin installed.

- [#28](https://github.com/cuespark/app/pull/28) [`8f1e1e0`](https://github.com/cuespark/app/commit/8f1e1e0dfb22f4c25cb096e1828e468fd215a35f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Overlay settings changed while a previous change was still saving are no longer lost.

- [#28](https://github.com/cuespark/app/pull/28) [`118ddc6`](https://github.com/cuespark/app/commit/118ddc6c53fe086da75556611100e57c260803da) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Signing in with a different account on a PC no longer mixes that PC's actions, overlays and plugin data into the new account. Cloud sync pauses and asks whether to copy the data to the new account.

- [#28](https://github.com/cuespark/app/pull/28) [`7034378`](https://github.com/cuespark/app/commit/7034378ed17130fb4f3ef9ce7e9df68ed023bed4) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - When an action or queue is edited on two devices before they sync, changes to different settings are now combined instead of one device overwriting the other (for example reordering on one PC no longer discards a handler edit made on another). Overwritten versions are kept as a local backup.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.12

## 0.1.0-alpha.21

### Minor Changes

- [#25](https://github.com/cuespark/app/pull/25) [`945cd6b`](https://github.com/cuespark/app/commit/945cd6bdd5fdd9db16291c8ad5070fd3696d4ec6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Handlers now time out (2 minutes by default) instead of blocking an action queue forever: the handler's `context.signal` aborts, a toast names it, and the rest of its chain stops. Handlers can set `timeout`, and `@cuespark/plugin/action` exports `abortableDelay`, `raceAbort` and `HandlerTimeoutError`. OBS requests no longer hang when OBS disconnects, and waiting for media playback stops when the source stops playing.

- [#25](https://github.com/cuespark/app/pull/25) [`a00d345`](https://github.com/cuespark/app/commit/a00d345a31ea3c963c471baedc2d415964836547) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Plugins can now only access their own settings, settings context, migrations and owned actions/commands, and `app.auth.send` only reaches routes granted to the plugin. Reading `core` settings and scripts keep full access.

### Patch Changes

- [#25](https://github.com/cuespark/app/pull/25) [`0760d46`](https://github.com/cuespark/app/commit/0760d46a62b67277fff29d96963213795b3b8076) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Clicking the menu item of the page you're already on no longer clears its toolbar and header.

- [#25](https://github.com/cuespark/app/pull/25) [`8235f3f`](https://github.com/cuespark/app/commit/8235f3f490a38d3e8f732093cd505cd28137d239) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Ask before installing plugins from your account's cloud catalog, only restore marketplace plugins automatically offered by Cuespark, and stop uninstalled plugins from coming back on the next sync.

- [#25](https://github.com/cuespark/app/pull/25) [`11ef607`](https://github.com/cuespark/app/commit/11ef6071dcfc2104fc98d1639894d50a1e351cb9) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - "Run program" no longer times out on programs that print a lot of output, toggling the process watcher no longer freezes the window, and local TTS gives up on a stuck Piper process after two minutes.

- [#25](https://github.com/cuespark/app/pull/25) [`5ecd3f3`](https://github.com/cuespark/app/commit/5ecd3f3e42373b1d32cfc9161f74ee0c07c2f82d) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Cancel subscriptions through a server route that sets the grace end date, so clients can no longer choose their own `endsAt`.

- [#25](https://github.com/cuespark/app/pull/25) [`ccd271f`](https://github.com/cuespark/app/commit/ccd271f592cdb4bd6a0ad6fc3f2fa044f09c500b) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Cloud sync keeps retrying after a failed sync, a network hiccup no longer signs you out (also when starting offline), and cloud overlays stay connected when their status can't be loaded.
- Updated dependencies [[`945cd6b`](https://github.com/cuespark/app/commit/945cd6bdd5fdd9db16291c8ad5070fd3696d4ec6), [`a00d345`](https://github.com/cuespark/app/commit/a00d345a31ea3c963c471baedc2d415964836547)]:
    - @cuespark/plugin@0.2.0-alpha.12
    - @cuespark/core@0.2.0-alpha.11

## 0.1.0-alpha.20

### Minor Changes

- [`6fa4ba0`](https://github.com/cuespark/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Upgrade to SvelteKit 3 and update all dependencies to their latest versions. The app now uses `#lib` / `#db` subpath imports and `$app/env`; the Tauri backend moves to rodio 0.22 and the latest crates.

### Patch Changes

- Updated dependencies [[`6fa4ba0`](https://github.com/cuespark/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b)]:
    - @cuespark/core@0.2.0-alpha.11
    - @cuespark/plugin@0.2.0-alpha.11
    - @cuespark/script-api@0.1.0-alpha.6
    - @cuespark/ui@0.2.0-alpha.11

## 0.1.0-alpha.19

### Minor Changes

- [`728032f`](https://github.com/cuespark/app/commit/728032f833cfb64c6f2ff3febdd45789d44c70cd) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add in-app auto-updates for GitHub Windows installs (check on startup and from Settings).

### Patch Changes

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Action editor: outline + detail panel instead of nested If cards, If handler with AND/OR condition groups (`condition-group` field, existing conditions are migrated), handler `outputs` and scope-aware `{variable}` suggestions. Adds `ConditionTreeNode`, `ConditionGroupFieldValue` and `HandlerOutputsSource` to the plugin SDK.

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI Actions plugin: describe an action in plain language and open the generated draft in the action editor. Adds `app.actions.openDraft`, `getTriggers`/`findTrigger`, `app.auth.send` and the `InputTextarea` UI component.

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Theme settings, a dedicated plugin detail page (`/plugins/[pluginKey]`), add-tile and widget menu on the dashboard, and remembered window size/position.

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - New UI components: `VariableAutocomplete` (also in Monaco JSON editors), `Widget`, `CopyButton` and a `masonry` attachment. Text inputs with variables now share the autocomplete instead of their own popover logic.

- Updated dependencies [[`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5), [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5), [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5)]:
    - @cuespark/core@0.2.0-alpha.10
    - @cuespark/plugin@0.2.0-alpha.10
    - @cuespark/script-api@0.1.0-alpha.5
    - @cuespark/ui@0.2.0-alpha.10

## 0.1.0-alpha.18

### Patch Changes

- [`0fb0f05`](https://github.com/cuespark/app/commit/0fb0f050c4418dfdd6ea5ac0e1e48b35c4ff5034) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - cloud storage sync

- Updated dependencies [[`0fb0f05`](https://github.com/cuespark/app/commit/0fb0f050c4418dfdd6ea5ac0e1e48b35c4ff5034)]:
    - @cuespark/script-api@0.1.0-alpha.4
    - @cuespark/ui@0.2.0-alpha.9
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/plugin@0.2.0-alpha.8

## 0.1.0-alpha.17

### Minor Changes

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Multi-PC Pro cloud sync: generic ConfigSync adapters, `app.records` / `user_plugin_records`, overlay project + dashboard sync, settings account/device split, and restore flow.

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

### Patch Changes

- Updated dependencies [[`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a), [`fd9558d`](https://github.com/cuespark/app/commit/fd9558d95834c054a5a50733f09c2149970ddbcd), [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a), [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a)]:
    - @cuespark/ui@0.2.0-alpha.8
    - @cuespark/plugin@0.2.0-alpha.8
    - @cuespark/script-api@0.1.0-alpha.3
    - @cuespark/core@0.2.0-alpha.4

## 0.1.0-alpha.16

### Patch Changes

- [`82a8d3d`](https://github.com/cuespark/app/commit/82a8d3dbecfa10d6435b08c329ba0f0b366840e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; null error in pocketbase

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/plugin@0.2.0-alpha.7

## 0.1.0-alpha.15

### Patch Changes

- [`cec0d23`](https://github.com/cuespark/app/commit/cec0d23142fb02df941a320f839a026be5fa8721) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; null error in pocketbase

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/plugin@0.2.0-alpha.7

## 0.1.0-alpha.14

### Patch Changes

- [`d41000c`](https://github.com/cuespark/app/commit/d41000c599cf167404047a1afdf97e5d473a07a9) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix; null error in pocketbase

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/plugin@0.2.0-alpha.7

## 0.1.0-alpha.13

### Patch Changes

- [`57be460`](https://github.com/cuespark/app/commit/57be46079e78960c2e6e1e7e5315efdb953f4e06) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add auth and cloud features

- Updated dependencies [[`57be460`](https://github.com/cuespark/app/commit/57be46079e78960c2e6e1e7e5315efdb953f4e06)]:
    - @cuespark/script-api@0.1.0-alpha.2
    - @cuespark/plugin@0.2.0-alpha.7
    - @cuespark/ui@0.2.0-alpha.7
    - @cuespark/core@0.2.0-alpha.4

## 0.1.0-alpha.12

### Patch Changes

- [`0f5c693`](https://github.com/cuespark/app/commit/0f5c6932777b6622cde1915fa06d045294a96ab7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - major version update, to much to describe and no need

- [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; update UI

- [`e1ba62a`](https://github.com/cuespark/app/commit/e1ba62adf13bea9c0757fe0ead16e02b52788bc0) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; add toolbar and change app design

- [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; add new rankings plugin

- Updated dependencies [[`0f5c693`](https://github.com/cuespark/app/commit/0f5c6932777b6622cde1915fa06d045294a96ab7), [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f), [`e1ba62a`](https://github.com/cuespark/app/commit/e1ba62adf13bea9c0757fe0ead16e02b52788bc0), [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f)]:
    - @cuespark/script-api@0.1.0-alpha.1
    - @cuespark/plugin@0.2.0-alpha.6
    - @cuespark/ui@0.2.0-alpha.6
    - @cuespark/core@0.2.0-alpha.4

## 0.1.0-alpha.11

### Patch Changes

- [`d9ac5f6`](https://github.com/cuespark/app/commit/d9ac5f6353bb12b219542296f6d7e30d627ea75f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - many small fixes

- Updated dependencies [[`d9ac5f6`](https://github.com/cuespark/app/commit/d9ac5f6353bb12b219542296f6d7e30d627ea75f)]:
    - @cuespark/ui@0.2.0-alpha.5
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/plugin@0.2.0-alpha.4

## 0.1.0-alpha.10

### Minor Changes

- [`0e99d9c`](https://github.com/cuespark/app/commit/0e99d9c8a1afbeb18240644625b10b05d06f6a9d) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add cooldown to commands

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/plugin@0.2.0-alpha.4

## 0.1.0-alpha.9

### Minor Changes

- [`3092a9b`](https://github.com/cuespark/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix build errors

### Patch Changes

- Updated dependencies [[`3092a9b`](https://github.com/cuespark/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c)]:
    - @cuespark/plugin@0.2.0-alpha.4
    - @cuespark/core@0.2.0-alpha.4
    - @cuespark/ui@0.2.0-alpha.4

## 0.1.0-alpha.8

### Minor Changes

- [`7bdd844`](https://github.com/cuespark/app/commit/7bdd844fb834aa514c405a1160061141c9bda048) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Added overlay support and fixes alot of issues and bugs

- [`980b053`](https://github.com/cuespark/app/commit/980b053831a05d1c118671bd47e3bd6e5a19931d) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Extended OBS functionality with more triggers and handlers

- [`422c52c`](https://github.com/cuespark/app/commit/422c52c2750aed79247260433ce76d6746c51f93) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add new hotkey and queue triggers and handlers

- [`d0ed399`](https://github.com/cuespark/app/commit/d0ed399c80621c3f0d4941fd6d39bacd406b99d4) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - change commands UI design, to align with actions and other parts of the app

### Patch Changes

- Updated dependencies [[`980b053`](https://github.com/cuespark/app/commit/980b053831a05d1c118671bd47e3bd6e5a19931d), [`422c52c`](https://github.com/cuespark/app/commit/422c52c2750aed79247260433ce76d6746c51f93), [`d0ed399`](https://github.com/cuespark/app/commit/d0ed399c80621c3f0d4941fd6d39bacd406b99d4)]:
    - @cuespark/plugin@0.1.0-alpha.1
    - @cuespark/core@0.2.0-alpha.3
    - @cuespark/ui@0.2.0-alpha.3

## 0.1.0-alpha.7

### Patch Changes

- [`caf4950`](https://github.com/cuespark/app/commit/caf49507198b8beba2490c74b9d6c52ef783daa7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Remove macos builds

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.2
    - @cuespark/plugin-bot@0.1.1-alpha.2
    - @cuespark/plugin-handlers@0.1.1-alpha.2
    - @cuespark/plugin-obs@0.1.1-alpha.2
    - @cuespark/plugin-tts@0.1.1-alpha.2
    - @cuespark/plugin-twitch@0.1.1-alpha.2
    - @cuespark/plugin-websocket@0.1.1-alpha.2
    - @cuespark/plugin-youtube@0.1.1-alpha.2

## 0.1.0-alpha.6

### Patch Changes

- [`ac3acee`](https://github.com/cuespark/app/commit/ac3acee81af2a2258b83f6f53c8b2e72330f0e0f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Dont ignore config scripts

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.2
    - @cuespark/plugin-bot@0.1.1-alpha.2
    - @cuespark/plugin-handlers@0.1.1-alpha.2
    - @cuespark/plugin-obs@0.1.1-alpha.2
    - @cuespark/plugin-tts@0.1.1-alpha.2
    - @cuespark/plugin-twitch@0.1.1-alpha.2
    - @cuespark/plugin-websocket@0.1.1-alpha.2
    - @cuespark/plugin-youtube@0.1.1-alpha.2

## 0.1.0-alpha.5

### Patch Changes

- [`0430e4a`](https://github.com/cuespark/app/commit/0430e4a74ee3df6894c9576ad107377866dbfdbd) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - build

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.2
    - @cuespark/plugin-bot@0.1.1-alpha.2
    - @cuespark/plugin-handlers@0.1.1-alpha.2
    - @cuespark/plugin-obs@0.1.1-alpha.2
    - @cuespark/plugin-tts@0.1.1-alpha.2
    - @cuespark/plugin-twitch@0.1.1-alpha.2
    - @cuespark/plugin-websocket@0.1.1-alpha.2
    - @cuespark/plugin-youtube@0.1.1-alpha.2

## 0.1.0-alpha.4

### Patch Changes

- [`361e3a2`](https://github.com/cuespark/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - build

- Updated dependencies [[`361e3a2`](https://github.com/cuespark/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb)]:
    - @cuespark/plugin-websocket@0.1.1-alpha.2
    - @cuespark/plugin-twitch@0.1.1-alpha.2
    - @cuespark/core@0.1.1-alpha.2
    - @cuespark/plugin-handlers@0.1.1-alpha.2
    - @cuespark/plugin-bot@0.1.1-alpha.2
    - @cuespark/plugin-tts@0.1.1-alpha.2
    - @cuespark/ui@0.1.1-alpha.2
    - @cuespark/plugin-obs@0.1.1-alpha.2
    - @cuespark/plugin-youtube@0.1.1-alpha.2

## 0.1.0-alpha.3

### Patch Changes

- [`b3f8d29`](https://github.com/cuespark/app/commit/b3f8d297f942171acdcf8b35722e1f7c6be5f8b6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Build

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.1
    - @cuespark/plugin-bot@0.1.1-alpha.1
    - @cuespark/plugin-handlers@0.1.1-alpha.1
    - @cuespark/plugin-obs@0.1.1-alpha.1
    - @cuespark/plugin-tts@0.1.1-alpha.1
    - @cuespark/plugin-twitch@0.1.1-alpha.1
    - @cuespark/plugin-websocket@0.1.1-alpha.1
    - @cuespark/plugin-youtube@0.1.1-alpha.1

## 0.1.0-alpha.2

### Patch Changes

- Build

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.1
    - @cuespark/ui@0.1.1-alpha.1
    - @cuespark/plugin-bot@0.1.1-alpha.1
    - @cuespark/plugin-handlers@0.1.1-alpha.1
    - @cuespark/plugin-obs@0.1.1-alpha.1
    - @cuespark/plugin-tts@0.1.1-alpha.1
    - @cuespark/plugin-twitch@0.1.1-alpha.1
    - @cuespark/plugin-websocket@0.1.1-alpha.1
    - @cuespark/plugin-youtube@0.1.1-alpha.1

## 0.1.0-alpha.1

### Patch Changes

- [`f41f469`](https://github.com/cuespark/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - first release

- Updated dependencies [[`f41f469`](https://github.com/cuespark/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc)]:
    - @cuespark/core@0.1.1-alpha.0
    - @cuespark/ui@0.1.1-alpha.0
    - @cuespark/plugin-bot@0.1.1-alpha.0
    - @cuespark/plugin-handlers@0.1.1-alpha.0
    - @cuespark/plugin-obs@0.1.1-alpha.0
    - @cuespark/plugin-tts@0.1.1-alpha.0
    - @cuespark/plugin-twitch@0.1.1-alpha.0
    - @cuespark/plugin-websocket@0.1.1-alpha.0
    - @cuespark/plugin-youtube@0.1.1-alpha.0
