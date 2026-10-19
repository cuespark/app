# @stream-kit/plugin-voice

## 0.1.0-alpha.2

### Patch Changes

- [#40](https://github.com/stream-kit-app/app/pull/40) [`c265c0f`](https://github.com/stream-kit-app/app/commit/c265c0f36e975dfd6b8d2aa9846741b75c18acc6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Plugin updates now respect `streamKitVersion`. The update check skips a release that needs a newer Stream Kit instead of offering one that fails to load (for example `Failed to resolve module specifier "@stream-kit/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Stream Kit `0.1.0-alpha.25` or newer.
- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.1.0-alpha.1

### Minor Changes

- [#38](https://github.com/stream-kit-app/app/pull/38) [`767891c`](https://github.com/stream-kit-app/app/commit/767891cf369b95753877df653ac107203e52e2dc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add local speech recognition and the **Voice** plugin.

    - `app.speech` runs Whisper (whisper.cpp) on the PC: it downloads the runtime and models with progress, cancel and SHA-256 verification, captures the microphone in the app backend, detects speech, and emits transcripts for continuous listening and push-to-talk. Audio never leaves the computer.
    - The new **Voice** plugin has one **Voice → Settings** page for everything (runtime and model downloads, microphone, captions, voice commands, example actions, live transcripts), plus **Voice command** (phrases, with tolerance for small recognition errors), **Voice intent** (AI, 1 credit per command) and **Speech recognized** triggers, push-to-talk by hotkey or Stream Deck, a wake word ("Kit, zet BRB aan"), and live captions with optional translation.
    - Voice commands pass the phrases of active Voice command triggers to Whisper as a hint (short commands went from 15/18 to 18/18 correct in tests) and ignore commands with low word confidence, so noise during push-to-talk doesn't start actions. `app.speech` transcripts include `confidence`, and `configure` takes a `pushToTalkPrompt`.
    - New **Captions** overlay widget for OBS, with interim and final lines, fade out and translation below or instead of the original.
    - `app.ai.translate()` and `POST /api/ai/translate` translate short text for about 1 credit per 1000 characters, so continuous captions stay affordable.
    - `app.hotkeys.register()` takes an `onRelease` option for push-to-talk, and plugin settings get a `hotkey` field type.

### Patch Changes

- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11
