# @cuespark/plugin-ai-actions

## 0.1.0-alpha.5

### Minor Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - **Edit with AI**: open an existing action, describe what to change and the AI plugin changes it in the open editor. Untouched triggers and handlers keep their settings, nothing is saved until you save, and **Cancel** restores the action. Costs 10 AI credits per attempt.

    - Plugins can add buttons to the action editor header with `app.actions.registerEditorAction({ id, label, icon?, isAvailable?, run })`. `run` gets the editor's form state (`getRecord()`) and can replace it (`apply(changes)`). Buttons are removed when the plugin is disabled.
    - `app.actions.openEditor(id, { changes? })` opens the editor for a stored action, optionally with replaced, unsaved content.

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `app.ai.extract()` and an **Extract** handler that pull named values out of a text.

    - `app.ai.extract({ text, fields })` returns `values` with one entry per field (`{ key, description?, type? }`, up to 20), `null` when the text doesn't say. It costs 1 AI credit and treats the text as data, so it can't steer the result.
    - The AI plugin's **Extract** handler stores each field in its own variable (for example `{title}` and `{artist}` from a song request) plus `{aiExtracted}` as JSON. It only appears on app versions that have `app.ai.extract`.

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - One intent check for chat and voice.

    - The AI plugin's intent checks work for any text source. Its public API `intents` (`registerSource`, `register`, `unregister`, `submit`) lets other plugins add sources; out-of-credit and sign-in pauses are shared, caps stay per source. Checks stop while the AI plugin is disabled.
    - **Voice intent** now runs through the AI plugin instead of its own copy of the logic. Its trigger, conditions and settings are unchanged; it needs the AI plugin enabled.
    - **Chat message intent** skips messages from the connected Twitch bot account, so an action that replies in chat can't trigger itself.
    - Bot chat messages get `fromBot` (Twitch bot account). The Bot plugin drops its Twitch/YouTube chat subscription while disabled and restores it, including other plugins' subscriptions, when enabled again.

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.1.0-alpha.4

### Patch Changes

- [#40](https://github.com/cuespark/app/pull/40) [`c265c0f`](https://github.com/cuespark/app/commit/c265c0f36e975dfd6b8d2aa9846741b75c18acc6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Plugin updates now respect `cuesparkVersion`. The update check skips a release that needs a newer Cuespark instead of offering one that fails to load (for example `Failed to resolve module specifier "@cuespark/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Cuespark `0.1.0-alpha.25` or newer.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.1.0-alpha.3

### Minor Changes

- [#38](https://github.com/cuespark/app/pull/38) [`767891c`](https://github.com/cuespark/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add AI to actions and plugins, metered in daily AI credits of the Cuespark account.

    - Plugins and scripts get `app.ai`: `generateText()` writes short, stream-safe text, `classify()` picks one of up to 20 labels for a text, and `usage` / `getUsage()` / `onUsageChange()` report the credits left today. Errors carry a `code` such as `quota-exceeded` or `subscription-required`, and each plugin is limited to 60 calls a minute.
    - The AI Actions plugin is now called **AI** and adds a **Generate text** handler (output in `{aiText}` or a variable you name), a **Classify** handler (`{aiLabel}`, `{aiConfidence}`), a **Chat message intent** trigger that fires when a Twitch or YouTube chat message means what you describe, and an **AI credits** dashboard widget. All intent actions share one AI check per chat message, with cooldowns and a per-minute cap to limit the spend. Intent triggers connect on their own when the Bot plugin starts after them.
    - Plugins other than the AI plugin ask for permission the first time they use AI. The answer is stored per plugin and can be changed under **AI access** on the plugin page; denied calls reject with code `not-allowed`.
    - `subscription.aiEnabled` tells whether the account's plan includes AI; `app.ai.available` and the AI plugin respect it.
    - The **Create action with AI** page shows the shared AI credits instead of generations left.
    - The Bot plugin API gets `subscribeChatMessages(filter, handler)` for Twitch and YouTube chat through one shared subscription.

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.1.0-alpha.2

### Patch Changes

- No functional changes (version bump caused by the Changesets v3 pre-mode migration).

## 0.1.0-alpha.1

### Minor Changes

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI Actions plugin: describe an action in plain language and open the generated draft in the action editor. Adds `app.actions.openDraft`, `getTriggers`/`findTrigger`, `app.auth.send` and the `InputTextarea` UI component.
