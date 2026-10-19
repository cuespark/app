---
'@cuespark/app': patch
'@cuespark/plugin-tts': patch
'@cuespark/plugin-voice': patch
'@cuespark/plugin-ai-actions': patch
---

Plugin updates now respect `cuesparkVersion`. The update check skips a release that needs a newer Cuespark instead of offering one that fails to load (for example `Failed to resolve module specifier "@cuespark/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Cuespark `0.1.0-alpha.25` or newer.
