---
'@stream-kit/ui': minor
'@stream-kit/plugin-tts': patch
'@stream-kit/app': patch
---

Add `@stream-kit/ui/pagination` for long lists: `Pagination` renders previous/next and page-number controls, and `Paginator` splits a reactive list into pages on the client. The ElevenLabs voices page uses it to show 50 voices per page instead of rendering every voice at once, so accounts with thousands of voices stay responsive. Search and the All/My voices filter still cover the whole list.
