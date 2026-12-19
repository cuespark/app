---
'@cuespark/app': minor
'@cuespark/plugin': minor
'@cuespark/script-api': minor
'@cuespark/plugin-ai-actions': minor
---

**Edit with AI**: open an existing action, describe what to change and the AI plugin changes it in the open editor. Untouched triggers and handlers keep their settings, nothing is saved until you save, and **Cancel** restores the action. Costs 10 AI credits per attempt.

- Plugins can add buttons to the action editor header with `app.actions.registerEditorAction({ id, label, icon?, isAvailable?, run })`. `run` gets the editor's form state (`getRecord()`) and can replace it (`apply(changes)`). Buttons are removed when the plugin is disabled.
- `app.actions.openEditor(id, { changes? })` opens the editor for a stored action, optionally with replaced, unsaved content.
