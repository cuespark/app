# @stream-kit/plugin-ai-actions

## 0.1.0-alpha.4

### Patch Changes

- [#40](https://github.com/stream-kit-app/app/pull/40) [`c265c0f`](https://github.com/stream-kit-app/app/commit/c265c0f36e975dfd6b8d2aa9846741b75c18acc6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Plugin updates now respect `streamKitVersion`. The update check skips a release that needs a newer Stream Kit instead of offering one that fails to load (for example `Failed to resolve module specifier "@stream-kit/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Stream Kit `0.1.0-alpha.25` or newer.
- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.1.0-alpha.3

### Minor Changes

- [#38](https://github.com/stream-kit-app/app/pull/38) [`767891c`](https://github.com/stream-kit-app/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add AI to actions and plugins, metered in daily AI credits of the Stream Kit account.

    - Plugins and scripts get `app.ai`: `generateText()` writes short, stream-safe text, `classify()` picks one of up to 20 labels for a text, and `usage` / `getUsage()` / `onUsageChange()` report the credits left today. Errors carry a `code` such as `quota-exceeded` or `subscription-required`, and each plugin is limited to 60 calls a minute.
    - The AI Actions plugin is now called **AI** and adds a **Generate text** handler (output in `{aiText}` or a variable you name), a **Classify** handler (`{aiLabel}`, `{aiConfidence}`), a **Chat message intent** trigger that fires when a Twitch or YouTube chat message means what you describe, and an **AI credits** dashboard widget. All intent actions share one AI check per chat message, with cooldowns and a per-minute cap to limit the spend. Intent triggers connect on their own when the Bot plugin starts after them.
    - Plugins other than the AI plugin ask for permission the first time they use AI. The answer is stored per plugin and can be changed under **AI access** on the plugin page; denied calls reject with code `not-allowed`.
    - `subscription.aiEnabled` tells whether the account's plan includes AI; `app.ai.available` and the AI plugin respect it.
    - The **Create action with AI** page shows the shared AI credits instead of generations left.
    - The Bot plugin API gets `subscribeChatMessages(filter, handler)` for Twitch and YouTube chat through one shared subscription.

### Patch Changes

- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.1.0-alpha.2

### Patch Changes

- No functional changes (version bump caused by the Changesets v3 pre-mode migration).

## 0.1.0-alpha.1

### Minor Changes

- [`420bdcd`](https://github.com/stream-kit-app/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI Actions plugin: describe an action in plain language and open the generated draft in the action editor. Adds `app.actions.openDraft`, `getTriggers`/`findTrigger`, `app.auth.send` and the `InputTextarea` UI component.
