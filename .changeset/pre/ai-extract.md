---
'@cuespark/app': minor
'@cuespark/plugin': minor
'@cuespark/script-api': minor
'@cuespark/plugin-ai-actions': minor
---

Add `app.ai.extract()` and an **Extract** handler that pull named values out of a text.

- `app.ai.extract({ text, fields })` returns `values` with one entry per field (`{ key, description?, type? }`, up to 20), `null` when the text doesn't say. It costs 1 AI credit and treats the text as data, so it can't steer the result.
- The AI plugin's **Extract** handler stores each field in its own variable (for example `{title}` and `{artist}` from a song request) plus `{aiExtracted}` as JSON. It only appears on app versions that have `app.ai.extract`.
