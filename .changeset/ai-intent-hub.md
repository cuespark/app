---
'@cuespark/plugin-ai-actions': minor
'@cuespark/plugin-voice': minor
'@cuespark/plugin-bot': minor
'@cuespark/script-api': patch
---

One intent check for chat and voice.

- The AI plugin's intent checks work for any text source. Its public API `intents` (`registerSource`, `register`, `unregister`, `submit`) lets other plugins add sources; out-of-credit and sign-in pauses are shared, caps stay per source. Checks stop while the AI plugin is disabled.
- **Voice intent** now runs through the AI plugin instead of its own copy of the logic. Its trigger, conditions and settings are unchanged; it needs the AI plugin enabled.
- **Chat message intent** skips messages from the connected Twitch bot account, so an action that replies in chat can't trigger itself.
- Bot chat messages get `fromBot` (Twitch bot account). The Bot plugin drops its Twitch/YouTube chat subscription while disabled and restores it, including other plugins' subscriptions, when enabled again.
