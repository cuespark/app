---
'@cuespark/app': minor
'@cuespark/ui': minor
---

**Run script** gets a **Generate with AI** button: describe the script in plain language, or what to change in the current one, and AI writes the TypeScript with the same types as the editor. The result is type-checked, gets one repair round when it has errors, and replaces the field (Ctrl+Z restores it). Costs 10 AI credits per attempt.

`@cuespark/ui/monaco` adds `getTypescriptDiagnostics(source, { extraLibs, modelUri })` to type-check TypeScript without an open editor.
