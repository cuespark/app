# @stream-kit/plugin-tts

## 0.2.0-alpha.11

### Patch Changes

- [#40](https://github.com/stream-kit-app/app/pull/40) [`c265c0f`](https://github.com/stream-kit-app/app/commit/c265c0f36e975dfd6b8d2aa9846741b75c18acc6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Plugin updates now respect `streamKitVersion`. The update check skips a release that needs a newer Stream Kit instead of offering one that fails to load (for example `Failed to resolve module specifier "@stream-kit/ui/pagination"`), and the install check no longer lets every `0.1.0` prerelease satisfy a constraint such as `>=0.1.0-alpha.25`. TTS, Voice and AI now require Stream Kit `0.1.0-alpha.25` or newer.
- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.2.0-alpha.10

### Patch Changes

- [#38](https://github.com/stream-kit-app/app/pull/38) [`0cef425`](https://github.com/stream-kit-app/app/commit/0cef425d65afc1275d529a408fca587ee6c8e0e7) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Add `@stream-kit/ui/pagination` for long lists: `Pagination` renders previous/next and page-number controls, and `Paginator` splits a reactive list into pages on the client. The ElevenLabs voices page uses it to show 50 voices per page instead of rendering every voice at once, so accounts with thousands of voices stay responsive. Search and the All/My voices filter still cover the whole list.
- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.2.0-alpha.9

### Minor Changes

- [`f12ff7e`](https://github.com/stream-kit-app/app/commit/f12ff7eba2bfb6d504d15703ecaa044dfd304e3a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Back up cloned ElevenLabs voices on this device and restore them automatically when the API key changes to another account. Voices cloned in Stream Kit are saved with their samples; existing clones get a **Back up** button. Restored voices keep their tuning, and the default voice and Speak Text actions move to the new voice id. Plugins that update a user's action no longer take over its ownership.

### Patch Changes

- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.2.0-alpha.8

### Patch Changes

- [#25](https://github.com/stream-kit-app/app/pull/25) [`945cd6b`](https://github.com/stream-kit-app/app/commit/945cd6bdd5fdd9db16291c8ad5070fd3696d4ec6) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - Handlers now time out (2 minutes by default) instead of blocking an action queue forever: the handler's `context.signal` aborts, a toast names it, and the rest of its chain stops. Handlers can set `timeout`, and `@stream-kit/plugin/action` exports `abortableDelay`, `raceAbort` and `HandlerTimeoutError`. OBS requests no longer hang when OBS disconnects, and waiting for media playback stops when the source stops playing.
- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.11

## 0.2.0-alpha.7

### Patch Changes

- Updated dependencies [[`6fa4ba0`](https://github.com/stream-kit-app/app/commit/6fa4ba0c9e2cf0a5951689ecae80dd1ae987410b)]:
    - @stream-kit/core@0.2.0-alpha.11

## 0.2.0-alpha.6

### Patch Changes

- [`420bdcd`](https://github.com/stream-kit-app/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - The core handlers plugin is now an optional dependency, so these plugins can be enabled on their own. Bot lists Twitch and YouTube as optional dependencies; Bot command and timer editors pick up the new variable autocomplete.

- [`420bdcd`](https://github.com/stream-kit-app/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - ElevenLabs voice library page with voice cloning and voice tuning, account widget, streamed audio playback and clearer speak errors. StreamElements settings moved to their own section.

- Updated dependencies [[`420bdcd`](https://github.com/stream-kit-app/app/commit/420bdcd3674f7cb80bffe334bb9f8c6b55fc22e5)]:
    - @stream-kit/core@0.2.0-alpha.10

## 0.2.0-alpha.5

### Minor Changes

- [`ee186f9`](https://github.com/stream-kit-app/app/commit/ee186f99f178557cd2119229fa30638b221a197a) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - feat; cloud features, design updates and much more

### Patch Changes

- Updated dependencies []:
    - @stream-kit/core@0.2.0-alpha.4

## 0.2.0-alpha.4

### Minor Changes

- [`3092a9b`](https://github.com/stream-kit-app/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - fix build errors

### Patch Changes

- Updated dependencies [[`3092a9b`](https://github.com/stream-kit-app/app/commit/3092a9bc2a3243d1220c971f38389ce80935624c)]:
    - @stream-kit/core@0.2.0-alpha.4

## 0.1.1-alpha.3

### Patch Changes

- Updated dependencies [[`980b053`](https://github.com/stream-kit-app/app/commit/980b053831a05d1c118671bd47e3bd6e5a19931d)]:
    - @stream-kit/core@0.2.0-alpha.3

## 0.1.1-alpha.2

### Patch Changes

- [`361e3a2`](https://github.com/stream-kit-app/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - build

- Updated dependencies [[`361e3a2`](https://github.com/stream-kit-app/app/commit/361e3a21cad6e3d85fca0d0029ced1facfd132bb)]:
    - @stream-kit/core@0.1.1-alpha.2

## 0.1.1-alpha.1

### Patch Changes

- Build

- Updated dependencies []:
    - @stream-kit/core@0.1.1-alpha.1

## 0.1.1-alpha.0

### Patch Changes

- [`f41f469`](https://github.com/stream-kit-app/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc) Thanks [@codeit-ninja](https://github.com/codeit-ninja)! - first release

- Updated dependencies [[`f41f469`](https://github.com/stream-kit-app/app/commit/f41f469bfdc09ac88637cc55f33097d821cf23cc)]:
    - @stream-kit/core@0.1.1-alpha.0
