---
'@cuespark/plugin-bot': patch
'@cuespark/plugin-discord': patch
'@cuespark/plugin-obs': patch
'@cuespark/plugin-quotes': patch
'@cuespark/plugin-tts': patch
'@cuespark/plugin-twitch': patch
'@cuespark/plugin-websocket': patch
'@cuespark/plugin-youtube': patch
---

The core handlers plugin is now an optional dependency, so these plugins can be enabled on their own. Bot lists Twitch and YouTube as optional dependencies; Bot command and timer editors pick up the new variable autocomplete.
