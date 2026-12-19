---
'@cuespark/app': patch
---

Fix the Bot plugin failing to load with `Failed to resolve module specifier "@cuespark/ui/monaco"`: the plugin host now provides `@cuespark/ui/monaco`.
