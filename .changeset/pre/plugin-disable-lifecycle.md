---
'@cuespark/plugin-twitch': patch
'@cuespark/plugin-youtube': patch
'@cuespark/plugin-obs': patch
'@cuespark/plugin-discord': patch
---

Disabling and re-enabling Twitch, YouTube, OBS or Discord no longer leaves old connections running (duplicate chat handlers, doubled YouTube polling), and pages and widgets keep updating afterwards.
