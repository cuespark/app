# @cuespark/plugin-handlers

## 0.2.0-alpha.13

### Patch Changes

- [`8a95529`](https://github.com/cuespark/app/commit/8a95529884bf876f6f7dd43d03852f2330e7067a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - **Run script** no longer stops scripts after 5 seconds. Scripts can now wait as long as the handler timeout (10 minutes), and stop when the action is stopped or times out (`context[0].signal`).
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.12

### Minor Changes

- [#38](https://github.com/cuespark/app/pull/38) [`0cef425`](https://github.com/cuespark/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add HTTP requests and webhooks to actions. The new **HTTP request** handler calls any URL with a method, headers and body, and exposes `httpStatus`, `httpOk`, `httpBody` and `httpHeaders` to later handlers.

    Webhooks are managed on a new **Core → Webhooks** page. Each one has a name, a path on the API server (`/webhook/<path>`), its own secret, and a response mode: answer `202` right away, or wait up to 30 seconds for a **Respond to webhook** handler. The **Webhook** trigger and the **Respond to webhook** handler both select a webhook from that list. Respond to webhook answers the request that started the action, or else the oldest request still waiting on the webhook. That way another action can send the answer. Unknown paths get `404` and wrong secrets get `401` from the server itself.

    Plugins get `app.http.request()`, which runs from the app backend so it isn't blocked by CORS. They also get `app.api.registerWebhook(path, listener, { secret })` and `app.api.getWebhookUrl(path)`.

    `InputText` from `@cuespark/ui/input` takes an `actions` prop: extra icon buttons joined to the right of the field, after the copy and show-password buttons. Those buttons now form one group with a single rounded end instead of separate rounded segments.

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.11

### Minor Changes

- [#34](https://github.com/cuespark/app/pull/34) [`47cbae0`](https://github.com/cuespark/app/commit/47cbae0e0d3f4a27d0b6ea6cc5c3488daaf4f106) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - New "Run command" handler in Core: runs a shell command such as `pnpm run start` or `node script.js {user}`, optionally waits for it to exit and exposes the exit code and output as action variables

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.10

### Patch Changes

- [#25](https://github.com/cuespark/app/pull/25) [`945cd6b`](https://github.com/cuespark/app/commit/945cd6bdd5fdd9db16291c8ad5070fd3696d4ec6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Handlers now time out (2 minutes by default) instead of blocking an action queue forever: the handler's `context.signal` aborts, a toast names it, and the rest of its chain stops. Handlers can set `timeout`, and `@cuespark/plugin/action` exports `abortableDelay`, `raceAbort` and `HandlerTimeoutError`. OBS requests no longer hang when OBS disconnects, and waiting for media playback stops when the source stops playing.
- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.9

### Patch Changes

- Updated dependencies [[`6fa4ba0`](https://github.com/cuespark/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b)]:
    - @cuespark/core@0.2.0-alpha.11

## 0.2.0-alpha.8

### Patch Changes

- [`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Action editor: outline + detail panel instead of nested If cards, If handler with AND/OR condition groups (`condition-group` field, existing conditions are migrated), handler `outputs` and scope-aware `{variable}` suggestions. Adds `ConditionTreeNode`, `ConditionGroupFieldValue` and `HandlerOutputsSource` to the plugin SDK.

- Updated dependencies [[`420bdcd`](https://github.com/cuespark/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5)]:
    - @cuespark/core@0.2.0-alpha.10

## 0.2.0-alpha.7

### Patch Changes

- [`0fb0f05`](https://github.com/cuespark/app/commit/0fb0f050c4418dfdd6ea5ac0e1e48b35c4ff5034) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - cloud storage sync

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.6

### Minor Changes

- [`ee186f9`](https://github.com/cuespark/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

### Patch Changes

- Updated dependencies []:
    - @cuespark/core@0.2.0-alpha.4

## 0.2.0-alpha.5

### Patch Changes

- [`57be460`](https://github.com/cuespark/app/commit/57be46079e78960c2e6e1e7e5315efdb953f4e06) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - add auth and cloud features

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

- [`361e3a2`](https://github.com/cuespark/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - build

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
