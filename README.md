<img src="banner.png" alt="Cuespark" width="100%" />

[![Version](https://img.shields.io/badge/version-0.1.0--alpha.0-blue)](https://github.com/cuespark/app)
[![Status](https://img.shields.io/badge/status-work%20in%20progress-orange)](#current-status)
[![License](https://img.shields.io/badge/license-Source%20Available-orange)](#license)

> [!WARNING]
> **Work in progress**
>
> Cuespark is in **active development**. Features, APIs, and the user interface may change at any time. Not everything described below is fully implemented or stable yet.
>
> Treat the app as an **experimental project** for now — not a production-ready tool.

**Cuespark** is a desktop automation platform: when something happens, do something. It combines a powerful **action system** (triggers → conditions → handlers) with a **plugin architecture**, so you can wire up Twitch, YouTube, Discord, OBS, Stream Deck, webhooks, hotkeys and anything else without building everything yourself.

Think of Cuespark as the central hub for your automations. Live streaming is the first thing it is great at — chat reactions, TTS, moderation, polls, channel points — but the same engine runs Discord bots, OBS scenes, desktop hotkeys and webhooks, all configurable through a visual interface.

## Table of contents

- [What can Cuespark do?](#what-can-cuespark-do)
    - [Actions](#actions--the-heart-of-the-app)
    - [Plugins](#plugins--platforms-and-extensions)
    - [Bot & commands](#bot--commands)
    - [Settings](#settings--internationalization)
- [Who is this for?](#who-is-this-for)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Current status](#current-status)
- [License](#license)

## What can Cuespark do?

### Actions — the heart of the app

Actions are rules you compose yourself. Each action consists of three parts:

| Part           | Description            | Examples                                                              |
| -------------- | ---------------------- | --------------------------------------------------------------------- |
| **Triggers**   | When something happens | Chat message, follow, channel point redemption, stream online/offline |
| **Conditions** | Optional filters       | Username contains X, message starts with Y, role is moderator         |
| **Handlers**   | What should happen     | Send message, delete message, play TTS, start a poll                  |

Actions are grouped, stored in a local database, and activated automatically when the app is running. Manage them from the **Actions** page.

### Plugins — platforms and extensions

Cuespark is built around plugins. Each plugin can register triggers, handlers, settings, and its own API.

#### Built-in plugins

| Plugin                          | Status         | Description                                                                                  |
| ------------------------------- | -------------- | -------------------------------------------------------------------------------------------- |
| [**Handlers**](plugins/core/) | In development | Audio playback and custom script handlers                                                    |
| [**Bot**](plugins/bot/) | In development | Chat bot: commands, timers, moderation, custom roles, built-in commands |
| [**Twitch**](plugins/twitch/)   | In development | OAuth, EventSub, chat, moderation, polls, predictions, raids, subs, channel points, and more |
| [**YouTube**](plugins/youtube/) | In development | Live chat, memberships, super chats/stickers, moderation, and stream status                  |
| [**GitHub**](plugins/github/)   | In development | Repository activity (commits, pull requests, issues, releases, workflow runs) and issue/release actions, including organization repositories |
| [**TTS**](plugins/tts/)         | In development | Text-to-speech via StreamElements or ElevenLabs                                              |

#### External plugins

You can also install **external plugins** as `.zip` files from the Plugins page.

> [!TIP]
> Want to build your own plugin? Use the [plugin-starter](https://github.com/cuespark/plugin-starter/generate) GitHub template. Install `@cuespark/plugin` and `@cuespark/core` from npm for types and runtime helpers. Add `@cuespark/ui` when you build custom Svelte views.

### Bot & commands

Chat bot features are managed by the **Bot** plugin (`@cuespark/plugin-bot`): custom commands, timers, moderation, custom roles, and built-in system commands. Open **Bot** in the sidebar (Overview, Commands, Timers, Moderation, Roles).

Use **Actions** for event-driven automation (triggers, conditions, handlers). Use **Bot → Commands** for chat-triggered shortcuts with their own handler lists.

> [!NOTE]
> Connect Twitch or YouTube from the **Plugins** page before chat commands can listen in your channel.

### Settings & internationalization

- Language — Dutch and English, more to be added later ..
- Appearance settings
- **Developer mode** with plugin hot-reload for plugin developers

## Who is this for?

| Audience        | What Cuespark offers                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------- |
| **Streamers**   | More control over chat, automations, and interactions — without complex scripts or scattered tools |
| **Power users** | Conditional logic: if this and that, then that                                                     |
| **Developers**  | Build and share custom plugins with the community                                                  |

The goal is not to replace existing tools one-to-one, but to provide an **open, extensible foundation** you can shape to your needs.

## Tech stack

| Layer              | Technology                                                         |
| ------------------ | ------------------------------------------------------------------ |
| Desktop shell      | [Tauri 2](https://tauri.app/) (Rust)                               |
| Frontend           | [SvelteKit](https://svelte.dev/) + [Svelte 5](https://svelte.dev/) |
| Styling            | [Tailwind CSS 4](https://tailwindcss.com/)                         |
| UI primitives      | [bits-ui](https://bits-ui.com/)                                    |
| Database           | SQLite via Tauri SQL + Drizzle ORM                                 |
| Package management | [pnpm](https://pnpm.io/) workspaces (monorepo)                     |
| Plugins            | Isolated JS bundles with a fixed API contract                      |

## Project structure

```
cuespark/
├── packages/
│   ├── app/              # Main application (SvelteKit + Tauri)
│   ├── core/             # Shared utilities (e.g. variable interpolation)
│   ├── ui/               # Shared UI primitives
│   ├── app-types/        # Type-only exports for plugin authors
│   └── plugin-template/  # Internal dev copy of plugin-starter template
├── plugins/
│   ├── core/             # Handlers plugin (audio, scripts) — npm: @cuespark/plugin-handlers
│   ├── commands/         # Chat commands plugin
│   ├── twitch/           # Twitch plugin
│   ├── youtube/          # YouTube plugin
│   ├── github/           # GitHub plugin
│   └── tts/              # Text-to-speech plugin
└── package.json          # Workspace root scripts
```

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) — LTS recommended
- [pnpm](https://pnpm.io/installation)
- [Rust](https://www.rust-lang.org/tools/install) — required for Tauri
- Platform-specific Tauri dependencies — see [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

### Installation

```bash
# Install dependencies
pnpm install

# Start the full local stack (packages, plugins, PocketBase, site, Tauri)
pnpm run dev
```

<details>
<summary><strong>Other scripts</strong></summary>

```bash
pnpm run build          # Production build
pnpm run check          # Typecheck across the workspace
pnpm run lint           # Linting & formatting check
pnpm run format         # Format code
pnpm run bootstrap      # Create missing .env files from .env.example
pnpm run dev:app        # Tauri + PocketBase only
pnpm run dev:site       # Marketing site + PocketBase only
pnpm run dev:docs       # Docs site only
pnpm run dev:all        # Same as `pnpm dev`, plus docs
pnpm run dev:packages   # Package/plugin watchers only
```

</details>

### Recommended IDE setup

[VS Code](https://code.visualstudio.com/) with the following extensions:

| Extension                                                                                    | Purpose                    |
| -------------------------------------------------------------------------------------------- | -------------------------- |
| [Svelte](https://marketplace.visualstudio.com/items?itemName=svelte.svelte-vscode)           | Svelte & SvelteKit support |
| [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode)         | Tauri CLI & debugging      |
| [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) | Rust language server       |

## Current status

> [!CAUTION]
> Cuespark is at version **0.1.0**. The limitations below apply until a stable release is available.

| Topic             | Status                                                                       |
| ----------------- | ---------------------------------------------------------------------------- |
| Stable release    | Not yet available — APIs, database schemas, and UI may break between commits |
| Plugin coverage   | Not all triggers and handlers are complete; plugins are still being expanded |
| YouTube plugin    | Recently added, still in active development                                  |
| Bot functionality | Bot plugin: commands, timers, moderation, built-in commands |
| Documentation     | Minimal — this README and the plugin template README are the starting point  |
| Distribution      | No public installer or release channel yet                                   |

> [!IMPORTANT]
> Contributions, feedback, and experimentation are welcome. Keep in mind the experimental nature of the project.

## License

[Source Available](LICENSE) — the source code is publicly visible for human reference only. It may not be used, distributed, scraped, or processed by automated systems or AI tools. See [LICENSE](LICENSE) and [robots.txt](robots.txt).
