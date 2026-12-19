# @cuespark/plugin-bot

## 0.2.0-alpha.12

### Minor Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - One intent check for chat and voice.

    - The AI plugin's intent checks work for any text source. Its public API `intents` (`registerSource`, `register`, `unregister`, `submit`) lets other plugins add sources; out-of-credit and sign-in pauses are shared, caps stay per source. Checks stop while the AI plugin is disabled.
    - **Voice intent** now runs through the AI plugin instead of its own copy of the logic. Its trigger, conditions and settings are unchanged; it needs the AI plugin enabled.
    - **Chat message intent** skips messages from the connected Twitch bot account, so an action that replies in chat can't trigger itself.
    - Bot chat messages get `fromBot` (Twitch bot account). The Bot plugin drops its Twitch/YouTube chat subscription while disabled and restores it, including other plugins' subscriptions, when enabled again.

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.11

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

## 0.2.0-alpha.10

### Patch Changes

- [#25](https://github.com/cuespark/app/pull/25) [`f119d8d`](https://github.com/cuespark/app/commit/f119d8d295a4eead114006f3c1c647e22b2f31a9) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - A slow or stuck chat command no longer blocks all later commands and moderation, and timers no longer call the Twitch API on every chat line.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.9

### Patch Changes

- Updated dependencies [[`6fa4ba0`](https://github.com/cuespark/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b)]:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.8

### Patch Changes

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - The core handlers plugin is now an optional dependency, so these plugins can be enabled on their own. Bot lists Twitch and YouTube as optional dependencies; Bot command and timer editors pick up the new variable autocomplete.

- Updated dependencies [[`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5)]:
    - @cuespark/core@0.2.0-alpha.10

## 0.2.0-alpha.7

### Minor Changes

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.6

### Patch Changes

- [`0f5c693`](https://github.com/cuespark/app/commit/0f5c6932777b6622cde1915fa06d045294a96ab7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - major version update, to much to describe and no need

- [`e1ba62a`](https://github.com/cuespark/app/commit/e1ba62adf13bea9c0757fe0ead16e02b52788bc0) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; add toolbar and change app design

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.5

### Minor Changes

- [`0e99d9c`](https://github.com/cuespark/app/commit/0e99d9c8a1afbeb18240644625b10b05d06f6a9d) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add cooldown to commands

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.4

### Minor Changes

- [`3092a9b`](https://github.com/cuespark/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix build errors

### Patch Changes

- Updated dependencies [[`3092a9b`](https://github.com/cuespark/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c)]:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.3

### Minor Changes

- [`d0ed399`](https://github.com/cuespark/app/commit/d0ed399c80621c3f0d4941fd6d39bacd406b99d4) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - change commands UI design, to align with actions and other parts of the app

### Patch Changes

- Updated dependencies [[`980b053`](https://github.com/cuespark/app/commit/980b053831a05d1c118671bd47e3bd6e5a19931d)]:
    - @cuespark/core@0.2.0-alpha.3

## 0.1.1-alpha.2

### Patch Changes

- [`361e3a2`](https://github.com/cuespark/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - build

- Updated dependencies [[`361e3a2`](https://github.com/cuespark/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb)]:
    - @cuespark/core@0.1.1-alpha.2

## 0.1.1-alpha.1

### Patch Changes

- Build

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.1

## 0.1.1-alpha.0

### Patch Changes

- [`f41f469`](https://github.com/cuespark/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - first release

- Updated dependencies [[`f41f469`](https://github.com/cuespark/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc)]:
    - @cuespark/core@0.1.1-alpha.0
