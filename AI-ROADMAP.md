# Cuespark — AI-roadmap

> Laatst bijgewerkt: 19 oktober 2026 (AI-fundament op branch `feat/ai-foundation`, nog niet gemerged)
> Doel: AI-features die Cuespark onderscheiden van StreamElements en Streamer.bot, gebouwd op één gedeeld fundament.

Legenda: `[x]` klaar · `[~]` deels klaar · `[ ]` nog open

## Visie

Cuespark ziet elk event van de stream (chat, follows, raids, OBS, hotkeys) en kan op alles reageren via acties. Een losse AI-chatbot heeft die context en die handen niet. De beste AI-features combineren dus **begrijpen** (wat gebeurt er, wat bedoelt de kijker) met **doen** (acties, OBS, TTS, overlays).

Volgorde van waarde:

1. **Fundament** dat alle andere features goedkoop maakt (`app.ai`, handlers, triggers, credits).
2. **Zichtbaar voor kijkers** (co-host): verkoopt zichzelf, levert clips op.
3. **Reden om te betalen** (moderatie): onmisbaar voor grotere kanalen.
4. **Tijdwinst voor de streamer** (spraak, recaps, copilot): houdt gebruikers vast.

## Principes

- **Geen open proxy.** De cloud heeft alleen vaste taak-routes; model, system prompt, output-schema en limieten liggen op de server vast.
- **Eén creditbudget per dag per account.** Elke taak kost credits naar gewicht; het abonnement bepaalt het budget.
- **Veilig op stream.** Alles wat AI live in chat of via TTS zegt, gaat langs een stream-safe prompt en een outputfilter. Kijkerstekst is data, nooit instructie.
- **Kosten onder controle.** Goedkope filters vóór elke AI-call, cooldowns, caps per minuut, en één call voor meerdere acties waar dat kan.
- **Toestemming.** Plugins van derden vragen de gebruiker eerst om AI te mogen gebruiken.
- **Lokaal waar het kan.** Spraakherkenning lokaal (geen kosten, geen privacyzorgen).

---

## 1. AI-fundament

- [x] **Cloud-routes (PocketBase)**: `POST /api/ai/generate-text`, `POST /api/ai/classify`, `GET /api/ai/usage`; `generate-action` naar hetzelfde creditsysteem
- [x] **Daily credits**: `ai_usage.credits` + `byFeature` + `byOrigin`, atomische reservering, teruggave bij mislukte calls
- [x] **Credits per abonnement**: `subscriptions.aiDailyCredits` (0 = standaard 500) en `subscriptions.aiDisabled` (AI uit per plan)
- [x] **`app.ai` in de plugin-API**: `generateText`, `classify`, `usage`, `getUsage`, `onUsageChange`, foutcodes, rate-limit per plugin (60/min, 4 tegelijk)
- [x] **Provider-seam** (`AiProvider`) zodat bring-your-own-key later kan
- [x] **Toestemming per plugin**: dialoog bij eerste AI-call van een plugin van derden; omzetten via **AI-toegang** op de pluginpagina
- [x] **AI-plugin** (key `ai-actions`, naam "AI"):
    - [x] Create action with AI (bestond al), nu op gedeelde credits
    - [x] Handler **Generate text** (`{aiText}` of eigen variabelenaam)
    - [x] Handler **Classify** (`{aiLabel}`, `{aiConfidence}`, + If)
    - [~] Handler **Extract** + `app.ai.extract` + `POST /api/ai/extract` (één variabele per veld + `{aiExtracted}`). Gebouwd en getypecheckt, nog niet tegen de echte API getest
    - [x] Trigger **Chat message intent** (Twitch + YouTube via Bot, één check per chatbericht voor alle intents, cooldowns, filters, cap per minuut)
    - [x] Widget **AI credits** op het dashboard
- [x] **Bot-API** `subscribeChatMessages(filter, handler)` voor gedeelde Twitch + YouTube chat
- [~] **Getest**: server-routes, migraties, atomische credits en de intent-hub met losse scripts. **Nog niet** in de draaiende app (editor, widget, live chat-intent, toestemmingsdialoog)
- [ ] Mergen naar `main` + release

### Open punten van het fundament

- [ ] **Kosten-proportionaliteit**: credits (1/2/10) staan los van echte kosten (Haiku classify ≪ Opus action-gen). Bijsturen op basis van `byFeature`- en `byOrigin`-data na een paar weken gebruik.
- [~] **Eigen bot-berichten filteren** (Twitch via `fromBot`, YouTube heeft geen bot-account; nog niet live getest): de intent-trigger herkent berichten van het eigen bot-account niet. Risico op een lus als een actie in chat antwoordt. Vraagt de bot-account-id van Twitch/YouTube in `BotChatMessage`.
- [ ] **Toestemmingsdialoog vs. andere dialogen**: een andere `app.confirm` die tegelijk opent sluit de AI-vraag, wat als "niet toestaan" wordt opgeslagen. Eigen modal of "opnieuw vragen" bij wegklikken.
- [ ] **Instellingen als conditions**: Intent / Minimum confidence / cooldowns zijn conditions die je kunt negeren of OR'en zonder effect (gedocumenteerd). Beter: echte trigger-velden, vraagt een app-uitbreiding van `TriggerDefinitionProps`.
- [ ] **Deploy-default `AI_MODEL`**: code zegt Opus, `docker-compose.yml` en lokale `.env` zeggen Sonnet. Eén keuze maken; `AI_ACTION_MODEL` is de nieuwe naam.
- [ ] **BYOK** (eigen Anthropic-key) als tweede `AiProvider`, voor power users zonder of naast abonnement.
- [~] **Bot-plugin later uitgeschakeld** (opgelost met suspend/resume van de bot-hub; nog niet live getest): de intent-hub houdt een subscription via de bot-hub vast als de Bot-plugin tijdens gebruik wordt uitgezet.

---

## 2. AI co-host — de headline-feature

Een personage met eigen naam, karakter en stem (ElevenLabs/Piper), optioneel met avatar-overlay. Reageert op chat, events en de streamer en onthoudt dingen over het kanaal en vaste kijkers ("welkom terug Bob, hoe ging je examen?").

- [ ] Persona-configuratie: naam, karakter, stem, taal, wat wel/niet mag
- [ ] Kanaalgeheugen: feiten over het kanaal en per kijker (opt-out per kijker, wissen per kijker)
- [ ] Reageren op events (follow, raid, sub) en op chat, met "alleen als aangesproken"-modus
- [ ] Spreken via TTS + tekst in chat; avatar-overlay met lip-sync of simpele animatie
- [ ] **Must-haves**: kill switch (hotkey + Stream Deck), outputfilter, max aantal reacties per minuut, nooit doen alsof hij de streamer is
- [ ] Nieuwe cloud-taak (bijv. `POST /api/ai/converse`) met vaste stream-safe prompt; persona en geheugen als data, niet als instructie

Bouwt op: `generateText`, TTS-plugin, overlays, Bot-chat-API. Grootste risico: wat de co-host live zegt. Begin met "alleen als aangesproken" en korte antwoorden.

## 3. Contextbewuste moderatie — de reden om te betalen

Regex-automod mist sarcasme, omzeilingen en vooral Nederlandstalige toxiciteit.

- [ ] Nieuwe mod-rule-conditie "AI: categorie" in de Bot-moderatie (`moderation-engine.ts` is al async)
- [ ] Categorieën: haat, intimidatie, seksueel, spam/scam, zelfpromotie; per categorie een actie (delete, timeout, warn)
- [ ] Modus **alleen voorstellen** (mod klikt ✓ in een dock) naast **automatisch**
- [ ] Uitleg per actie: waarom is dit bericht verwijderd
- [ ] Goedkoop voorfilter (lengte, rol, eerder gezien) en batching van berichten om credits te sparen
- [ ] Nederlands en Engels expliciet testen; vals-positieven loggen voor bijsturing

Bouwt op: `classify` (of een eigen moderatie-route met vaste categorieën), Bot-moderatie, cooldown-utilities.

## 4. Spraak als trigger — lokaal en uniek

Microfoon van de streamer → tekst (lokale Whisper) → trigger: "Kit, zet BRB-scene aan", "clip dat", "start een poll over X".

Status: gebouwd op `feat/ai-foundation` (plugin `voice`, `app.speech`), nog niet gemerged en nog niet in de draaiende app getest. Spraakdetectie, push-to-talk en het knippen van lange zinnen zijn met echte audio tegen whisper-server getest.

- [~] Lokale spraakherkenning: whisper.cpp b5454 (`whisper-server`) als achtergrondproces, microfoon via cpal in Rust, eigen spraakdetectie, push-to-talk (hotkey met `onRelease`, Stream Deck) en wake word ("Kit, …")
- [~] Triggers **Voice command** (vaste zinnen, fuzzy), **Voice intent** (AI, 1 credit per commando) en **Speech recognized**
- [~] Live ondertiteling als overlay-widget **Captions** (tussentijdse tekst optioneel)
- [~] Live vertaling van ondertitels: `POST /api/ai/translate`, ≈1 credit per 1000 tekens
- [ ] Transcript bewaren per stream, voor recaps (#5)

Open punten:

- [ ] In de app testen: setup-pagina, downloads, microfoon, hotkey-push-to-talk, Stream Deck, Captions-overlay in OBS, MSIX-build met microfoon-capability
- [ ] GPU-versie voor echt realtime ondertitels: Vulkan-build van whisper.cpp (AMD én NVIDIA; officiële releases hebben alleen CUDA, dus zelf bouwen in CI) of de CUDA-zip (285–685 MB) voor NVIDIA. Op CPU loopt Small ~0,5–1 s achter
- [ ] Ontbrekende Visual C++ Redistributable: nu een melding met downloadlink; eventueel de DLL's meeleveren
- [ ] Whisper verzint tekst bij ruis of muziek; filter en drempels bijstellen met echte streams
- [ ] Piper-downloads (TTS) overzetten op de nieuwe `downloads.rs` (voortgang, annuleren, checksum)

Bouwt op: Tauri-boundaries (Rust), intent-hub, overlays. Lokaal = geen credits voor herkenning.

## 5. Stream-recap — tijdwinst na elke stream

- [ ] Transcript + chat + events samenvatten tot highlights met tijdstempels
- [ ] Clip-suggesties (koppelen aan Twitch-clips/VOD-tijdstempels)
- [ ] VOD-titel, beschrijving en tags voorstellen
- [ ] Automatisch een recap-post in Discord (Discord-plugin bestaat al)
- [ ] Social posts (kort, per platform)

Bouwt op: transcript uit #4, event-log, nieuwe cloud-taak `summarize` (langere input, ander model en hogere creditkosten).

## 6. Hulp voor de streamer tijdens het streamen

- [ ] **Wat heb ik gemist?** samenvatting van drukke chat in één zin (dock of hotkey)
- [ ] **Vragen uit chat** apart uitgelicht in een widget (classify per bericht of in batches)
- [ ] **Stemmingsmeter** van de chat als overlay of widget

Bouwt op: `classify`, Bot-chat-API, dashboard-widgets. Let op creditverbruik bij drukke chats (batchen).

## 7. AI Actions → copilot

Van eenmalige draft naar een assistent in de action-editor.

- [~] Bestaande acties aanpassen: **Edit with AI** in de editor-header (`registerEditorAction` + `generate-action` met `currentAction`). Gebouwd en getypecheckt, nog niet tegen de echte API getest
- [~] **Generieke intent-hub**: chat en Voice delen één hub in de AI-plugin (`api.intents`); Voice heeft geen eigen classify-kopie meer. Nog niet live getest
- [~] **Run script genereren** met AI (`/api/ai/generate-script`, type-check + één reparatieronde). Gebouwd en getypecheckt, nog niet tegen de echte API getest
- [ ] Debuggen: "waarom vuurde mijn actie niet?" met logs als context
- [ ] Proactief voorstellen: "je hebt geen raid-actie, wil je er een?"
- [ ] Gesprek in plaats van één prompt (meerdere rondes, zelfde draft)

Bouwt op: bestaande `generate-action`-route en catalogus, logs, action-editor.

## Bewust niet (voor nu)

- Generieke chat-assistent in het dashboard zonder kanaalcontext: heeft iedereen al.
- AI-beeldgeneratie voor overlays: leuke demo, weinig terugkerend gebruik, duur.

---

## Referentie

### Credits (standaard 500 per dag, reset middernacht UTC)

| Taak                               | Credits | Model (env)                                        |
| ---------------------------------- | ------- | -------------------------------------------------- |
| Classify, chat-intent-check        | 1       | `AI_FAST_MODEL` (standaard `claude-haiku-5-5`)     |
| Extract                            | 1       | `AI_FAST_MODEL`                                    |
| Generate text                      | 2       | `AI_FAST_MODEL`                                    |
| Create action with AI (per poging) | 10      | `AI_ACTION_MODEL` → `AI_MODEL` → `claude-opus-5-5` |
| Edit with AI (per poging)          | 10      | `AI_ACTION_MODEL`                                  |
| Run script genereren (per poging)  | 10      | `AI_ACTION_MODEL`                                  |

### Statuscodes van alle AI-routes

401 niet ingelogd · 403 geen abonnement of `aiDisabled` · 429 credits op · 503 AI-dienst druk · 400 ongeldige invoer · 422 AI weigert · 500 overig

### Belangrijke bestanden

| Onderdeel                        | Pad                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Credits, toegang, Anthropic-call | `site/pb/pb_hooks/shared/ai-core.js`                                                                |
| Prompts generate-text / classify | `site/pb/pb_hooks/shared/ai-tasks.js`, routes in `site/pb/pb_hooks/ai_tasks.pb.js`                  |
| Action-generatie                 | `site/pb/pb_hooks/ai_actions.pb.js`, `site/pb/pb_hooks/shared/ai-actions.js`                        |
| Migraties                        | `site/pb/pb_migrations/1782000046_ai_credits.js`, `1782000047_ai_plan_toggle_and_origin.js`         |
| App-service + toestemming        | `packages/app/src/lib/core/ai/`                                                                     |
| Plugin-API                       | `PluginAppAiApi` in `packages/app/src/lib/core/plugins/plugin-app-api.types.ts`                     |
| AI-plugin                        | `plugins/ai-actions/src/` (handlers, `trigger/chat/intent.ts`, `lib/intent/intent-hub.ts`)          |
| Docs                             | `docs/plugins/ai-actions.mdx`, `docs/developers/plugin-api.mdx` (AI), `contributing/pocketbase.mdx` |
