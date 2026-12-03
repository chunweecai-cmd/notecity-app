# NoteCity

**Turn your class notes into a 12-minute recall game.** Paste notes, a lecture transcript or a PDF → get the key ideas and a quiz dungeon where every wrong answer hatches a monster you have to catch again in 1, 3, 7 and 14 days.

**▶ Try it: [notecity.pages.dev](https://notecity.pages.dev/?ref=github)** — free, no sign-up, your notes stay in your browser.

<p align="center"><img src="promo/demo.gif" width="300" alt="NoteCity demo: paste notes, get key ideas, swipe warm-up, quiz dungeon, mistake monsters"></p>

## Why

Re-reading notes feels like studying but doesn't test anything. NoteCity makes you retrieve, and brings back exactly what you got wrong, on a spaced schedule — without making you build flashcards first.

## The 12-minute loop

1. **Add material** — paste text, upload a PDF/TXT, or use a transcript.
2. **Key ideas** — a short summary and the terms that matter.
3. **60-second swipe** — true/false warm-up.
4. **Question dungeon** — multiple choice, true/false and "explain it" questions.
5. **Mistake monsters** — each wrong answer becomes a monster that returns right away, then after 1, 3, 7 and 14 days. One miss resets it.

## How it works

- **Plain static site, no build step.** ES modules + Tailwind CDN, about 2,500 lines of vanilla JS in [`js/`](js/).
- **Works fully on-device.** A rule-based extractor ([`js/nlp.js`](js/nlp.js), [`js/questions.js`](js/questions.js)) builds summaries and questions with no network calls.
- **Optional AI boost.** With the user's consent, text is sent through a Cloudflare Pages Function ([`functions/api/[[path]].js`](functions/api/%5B%5Bpath%5D%5D.js)) to any OpenAI-compatible API (the hosted version uses DeepSeek). The function has a per-IP rate limit and a site-wide daily cap. Nothing is logged.
- **No accounts.** Notes and progress live in `localStorage`. Usage stats are aggregate counters only — no IP, no cookies.

## Run it yourself

The front end is just files — serve the folder with anything:

```bash
npx serve .            # then open http://localhost:3000
```

The AI boost and stats need the Pages Function. Deploy the folder to Cloudflare Pages (or run `npx wrangler pages dev .`) and set:

| Variable | Type | Purpose |
|---|---|---|
| `AI_API_KEY` | secret | key for your OpenAI-compatible provider |
| `AI_BASE_URL` | var | e.g. `https://api.deepseek.com/v1` |
| `AI_MODEL` | var | e.g. `deepseek-chat` |
| `AI_PROVIDER` | var | `openai` (OpenAI-compatible) |
| `LIMIT_PER_MIN` | var | per-IP requests per minute (default 20) |
| `AI_DAILY_CAP` | var | site-wide AI calls per day (default 500) |
| `STATS` | KV binding | aggregate counters (optional) |
| `STATS_TOKEN` | secret | token for `GET /api/stats` (optional) |

Without these, the app still works with the on-device engine.

## Contributing

Issues and pull requests are welcome — especially on question quality from the rule engine, and on the review schedule. Please open an issue before large changes.

## Contact & policies

Support, refunds and privacy requests: [chunweecai@gmail.com](mailto:chunweecai@gmail.com). Hosted service: [Terms](https://notecity.pages.dev/terms.html) · [Privacy](https://notecity.pages.dev/privacy.html) · [Refunds](https://notecity.pages.dev/refund.html).

## License

[AGPL-3.0](LICENSE). You can use, modify and self-host NoteCity, including commercially; if you run a modified version as a service, you must share your source under the same license.

© 2026 chunweecai-cmd
