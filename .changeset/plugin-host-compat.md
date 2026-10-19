---
'@stream-kit/app': patch
'@stream-kit/plugin-tts': patch
'@stream-kit/plugin-voice': patch
'@stream-kit/plugin-ai-actions': patch
---

Plugin updates now respect `streamKitVersion`. The update check skips a release that needs a newer Stream Kit instead of offering one that fails to load (for example `Failed to resolve module specifier "@stream-kit/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Stream Kit `0.1.0-alpha.25` or newer.
