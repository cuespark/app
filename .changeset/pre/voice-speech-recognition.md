---
'@stream-kit/app': minor
'@stream-kit/plugin': minor
'@stream-kit/script-api': minor
'@stream-kit/plugin-voice': minor
'@stream-kit/pocketbase': minor
---

Add local speech recognition and the **Voice** plugin.

- `app.speech` runs Whisper (whisper.cpp) on the PC: it downloads the runtime and models with progress, cancel and SHA-256 verification, captures the microphone in the app backend, detects speech, and emits transcripts for continuous listening and push-to-talk. Audio never leaves the computer.
- The new **Voice** plugin has one **Voice → Settings** page for everything (runtime and model downloads, microphone, captions, voice commands, example actions, live transcripts), plus **Voice command** (phrases, with tolerance for small recognition errors), **Voice intent** (AI, 1 credit per command) and **Speech recognized** triggers, push-to-talk by hotkey or Stream Deck, a wake word ("Kit, zet BRB aan"), and live captions with optional translation.
- Voice commands pass the phrases of active Voice command triggers to Whisper as a hint (short commands went from 15/18 to 18/18 correct in tests) and ignore commands with low word confidence, so noise during push-to-talk doesn't start actions. `app.speech` transcripts include `confidence`, and `configure` takes a `pushToTalkPrompt`.
- New **Captions** overlay widget for OBS, with interim and final lines, fade out and translation below or instead of the original.
- `app.ai.translate()` and `POST /api/ai/translate` translate short text for about 1 credit per 1000 characters, so continuous captions stay affordable.
- `app.hotkeys.register()` takes an `onRelease` option for push-to-talk, and plugin settings get a `hotkey` field type.
