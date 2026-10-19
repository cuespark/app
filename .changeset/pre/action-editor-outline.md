---
'@cuespark/app': patch
'@cuespark/core': patch
'@cuespark/plugin': patch
'@cuespark/script-api': patch
'@cuespark/plugin-handlers': patch
'@cuespark/plugin-obs': patch
---

Action editor: outline + detail panel instead of nested If cards, If handler with AND/OR condition groups (`condition-group` field, existing conditions are migrated), handler `outputs` and scope-aware `{variable}` suggestions. Adds `ConditionTreeNode`, `ConditionGroupFieldValue` and `HandlerOutputsSource` to the plugin SDK.
