# Cuespark — Stream Deck plugin

Elgato Stream Deck plugin that connects to Cuespark’s inbound WebSocket API Server.

## Prerequisites

- Stream Deck 6.9+ (Node.js plugin host)
- Cuespark with **Settings → API Server** enabled and an access token
- Cuespark **Stream Deck** plugin enabled (for triggers, button registry, and feedback handlers)
- Optional: `@elgato/cli` globally (`npm i -g @elgato/cli`) for link/restart

## Develop

```bash
pnpm install
pnpm --filter @cuespark/streamdeck-plugin build
pnpm --filter @cuespark/streamdeck-plugin link
pnpm --filter @cuespark/streamdeck-plugin watch
```

Or after installing the CLI:

```bash
cd integrations/stream-deck
pnpm build
streamdeck link app.cuespark.streamdeck.sdPlugin
pnpm watch
```

## Configure

1. In Cuespark: enable API Server, copy the token.
2. In Stream Deck: add **Cuespark → Run Action** (or Toggle / Dial).
3. In the Property Inspector: paste host (`127.0.0.1`), port (`7892`), and token.
4. Set the Cuespark **Action ID** (numeric id from Actions) and optional **Alias**.

## Actions

| Action | Purpose |
| --- | --- |
| Run Action | `actions.runById` on keyDown + report key events |
| Toggle Action | Alternate two action ids and flip key state |
| Dial Control | Report dial/touch events; optional action on rotate/push |

Feedback from Cuespark handlers (`Set Title`, `Set Image`, …) arrives via `plugin:stream-deck.*` events.
