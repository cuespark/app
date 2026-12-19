---
'@cuespark/plugin-handlers': patch
---

**Run script** no longer stops scripts after 5 seconds. Scripts can now wait as long as the handler timeout (10 minutes), and stop when the action is stopped or times out (`context[0].signal`).
