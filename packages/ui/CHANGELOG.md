# @cuespark/ui

## 0.2.0-alpha.14

### Minor Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - **Run script** gets a **Generate with AI** button: describe the script in plain language, or what to change in the current one, and AI writes the TypeScript with the same types as the editor. The result is type-checked, gets one repair round when it has errors, and replaces the field (Ctrl+Z restores it). Costs 10 AI credits per attempt.

    `@cuespark/ui/monaco` adds `getTypescriptDiagnostics(source, { extraLibs, modelUri })` to type-check TypeScript without an open editor.

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.13

### Minor Changes

- [#38](https://github.com/cuespark/app/pull/38) [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add HTTP requests and webhooks to actions. The new **HTTP request** handler calls any URL with a method, headers and body, and exposes `httpStatus`, `httpOk`, `httpBody` and `httpHeaders` to later handlers.

    Webhooks are managed on a new **Core → Webhooks** page. Each one has a name, a path on the API server (`/webhook/<path>`), its own secret, and a response mode: answer `202` right away, or wait up to 30 seconds for a **Respond to webhook** handler. The **Webhook** trigger and the **Respond to webhook** handler both select a webhook from that list. Respond to webhook answers the request that started the action, or else the oldest request still waiting on the webhook. That way another action can send the answer. Unknown paths get `404` and wrong secrets get `401` from the server itself.

    Plugins get `app.http.request()`, which runs from the app backend so it isn't blocked by CORS. They also get `app.api.registerWebhook(path, listener, { secret })` and `app.api.getWebhookUrl(path)`.

    `InputText` from `@cuespark/ui/input` takes an `actions` prop: extra icon buttons joined to the right of the field, after the copy and show-password buttons. Those buttons now form one group with a single rounded end instead of separate rounded segments.

- [#38](https://github.com/cuespark/app/pull/38) [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `@cuespark/ui/pagination` for long lists: `Pagination` renders previous/next and page-number controls, and `Paginator` splits a reactive list into pages on the client. The ElevenLabs voices page uses it to show 50 voices per page instead of rendering every voice at once, so accounts with thousands of voices stay responsive. Search and the All/My voices filter still cover the whole list.

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.11

### Patch Changes

- [`6fa4ba0`](https://github.com/cuespark/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Upgrade to SvelteKit 3 and update all dependencies to their latest versions. The app now uses `#lib` / `#db` subpath imports and `$app/env`; the Tauri backend moves to rodio 0.22 and the latest crates.

- Updated dependencies [[`6fa4ba0`](https://github.com/cuespark/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b)]:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.10

### Patch Changes

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - AI Actions plugin: describe an action in plain language and open the generated draft in the action editor. Adds `app.actions.openDraft`, `getTriggers`/`findTrigger`, `app.auth.send` and the `InputTextarea` UI component.

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - New UI components: `VariableAutocomplete` (also in Monaco JSON editors), `Widget`, `CopyButton` and a `masonry` attachment. Text inputs with variables now share the autocomplete instead of their own popover logic.

- Updated dependencies [[`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5)]:
    - @cuespark/core@0.2.0-alpha.10

## 0.2.0-alpha.9

### Patch Changes

- [`0fb0f05`](https://github.com/cuespark/app/commit/0fb0f050c4418dfdd6ea5ac0e1e48b35c4ff5034) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - cloud storage sync

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.8

### Minor Changes

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Align shared UI with the blueprint design system: hybrid radius (sharp surfaces, lightly rounded controls), Panel `tone` variants, rail-style nav, and sharper structural surfaces (data-table, empty-state, menus, alerts, card blocks).

- [`fd9558d`](https://github.com/cuespark/app/commit/fd9558d95834c054a5a50733f09c2149970ddbcd) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `@cuespark/ui/blueprint` primitives (GridFrame, SectionRule, Crosshair, CellGrid, Panel, Eyebrow) and shared blueprint CSS utilities for the Cloudflare-style schematic design system.

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.7

### Patch Changes

- [`57be460`](https://github.com/cuespark/app/commit/57be46079e78960c2e6e1e7e5315efdb953f4e06) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add auth and cloud features

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.6

### Patch Changes

- [`0f5c693`](https://github.com/cuespark/app/commit/0f5c6932777b6622cde1915fa06d045294a96ab7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - major version update, to much to describe and no need

- [`fa91e18`](https://github.com/cuespark/app/commit/fa91e1878f18766e20bab985fb329d097b9eac3f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; update UI

- [`e1ba62a`](https://github.com/cuespark/app/commit/e1ba62adf13bea9c0757fe0ead16e02b52788bc0) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; add toolbar and change app design

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.5

### Patch Changes

- [`d9ac5f6`](https://github.com/cuespark/app/commit/d9ac5f6353bb12b219542296f6d7e30d627ea75f) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - many small fixes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.4

### Minor Changes

- [`3092a9b`](https://github.com/cuespark/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix build errors

### Patch Changes

- Updated dependencies [[`3092a9b`](https://github.com/cuespark/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c)]:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.3

### Minor Changes

- [`980b053`](https://github.com/cuespark/app/commit/980b053831a05d1c118671bd47e3bd6e5a19931d) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Extended OBS functionality with more triggers and handlers

- [`422c52c`](https://github.com/cuespark/app/commit/422c52c2750aed79247260433ce76d6746c51f93) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add new hotkey and queue triggers and handlers

### Patch Changes

- Updated dependencies [[`980b053`](https://github.com/cuespark/app/commit/980b053831a05d1c118671bd47e3bd6e5a19931d)]:
    - @cuespark/core@0.2.0-alpha.3

## 0.1.1-alpha.2

### Patch Changes

- Updated dependencies [[`361e3a2`](https://github.com/cuespark/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb)]:
    - @cuespark/core@0.1.1-alpha.2

## 0.1.1-alpha.1

### Patch Changes

- Build

- Updated dependencies []:
    - @cuespark/core@0.1.1-alpha.1

## 0.1.1-alpha.0

### Patch Changes

- [`f41f469`](https://github.com/cuespark/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - first release

- Updated dependencies [[`f41f469`](https://github.com/cuespark/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc)]:
    - @cuespark/core@0.1.1-alpha.0
