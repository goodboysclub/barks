# Good Boys Club Academy

A tiny language game for consenting adult human pups and good boys. Twelve languages, in every direction. The game is static and offline-ready, and makes no third-party request. One small Cloudflare function draws the picture a duel link shows where it is posted.

```bash
npm ci
npm run dev        # http://localhost:5180
npm run build      # type check, build, duel page → dist/
npm run preview    # serves dist/ on http://localhost:4180
npm test
npm run assets     # redraws icons and link previews in public/
npx wrangler dev    # after a build: dist/ and the duel-link function, as Cloudflare runs them
npm run voices     # speaks the lines into public/voice/ (see "The handler's voice")
```

Node 22.18 or later.

## The game

- **Twelve languages**: English, French, German, Italian, Spanish, Portuguese (Brazil), Dutch, Polish, Greek, Russian, Mandarin, Japanese. The interface follows the language the player speaks.
- **Five levels per language**: first words, at heel, ask nicely, after dark, fetch. Seven questions each, timed. Finishing a level opens the next.
- **The barks challenge**: match pairs against the clock, slow at first, then faster. It mixes every language whose first level is done, in a duel too; a newcomer who follows a duel link has none yet and plays on the sender's. It is no level: it has its own card on the home screen, padlocked with the reason until a first level is finished, and a button at the end of every level.
- **The home screen**: two blocks, one of them lit, and the lit one is what the main button starts. The course block holds the two languages, the name of the level picked and the five levels as tags (number, best score, padlock). The challenge block comes second, or first for a launch that followed a duel link. Words are kept to what the picture cannot say: a padlocked level or challenge names the level that opens it. The other languages in progress are in the grid a language button opens.
- **One score to share**: the barks challenge, under that name. Its result asks the player's name in one field; the badge carries that name, the pairs, and a flag for every language spoken. The post is the score in one plain sentence, an invitation to bark along (`share.claim` in `src/i18n/strings/`), and the link. A level has nothing to share.
- **A treat for finishing**: the five levels of a language done, the result shows a boutique code, and so does the home screen once in (`GIFT` in `src/links.ts`). The code is the same for everyone and is no secret; the promotion itself lives in the boutique's back office.

## Where things are

| | |
|---|---|
| `src/data/rows.ts`, `src/data/vocab/` | The 24 lines: who says them, which level, one file per language. The only place to edit a phrase. |
| `src/data/praise.ts` | What the handler says after a good answer. |
| `src/i18n/strings/` | Everything the interface says, one file per language. |
| `src/game/` | Level logic, barks, stopwatch, local storage. All pure. |
| `src/share/` | The badge (`badge.ts`), the picture drawn on the device (`card.ts`), the post, the duel link, and what a link shows where it is posted (`preview.ts`, `meta.ts`). |
| `worker/`, `wrangler.toml` | The Cloudflare function behind duel links. |
| `src/audio/` | Synthesized sounds, and the player for the voice clips. |
| `src/links.ts` | The name, the public address, the two outgoing links and their `utm` tags. |
| `scripts/voices/` | The voice pipeline. |

## Deploying

A push to `main` builds the game and publishes it twice. Nothing else is needed.

- **GitHub Pages** (`.github/workflows/pages.yml`): the plain files.
- **Cloudflare** (`.github/workflows/cloudflare.yml`, `wrangler.toml`): the same files, and the function in `worker/` that gives every duel link its own preview. It deploys once the repository has the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

The address is `https://barks.goodboys.club/`, fixed in `src/links.ts`. Which of the two answers there is the DNS record of `barks`, declared in the `dnscontrol` repository: a CNAME to `goodboysclub.github.io` is GitHub Pages; the same record through Cloudflare's proxy is Cloudflare, by the route in `wrangler.toml`. The game plays the same on both. Only Cloudflare draws each sender's badge.

- `/c/` is the page behind every duel link.
- Opened over plain `http://`, the page takes itself to `https://` before it starts (`overHttps` in `src/links.ts`): Cloudflare answers http as it is.
- A new version takes over as soon as it is downloaded, and the open page reloads itself to show it: at once while the player is still at the 18+ door, otherwise once the player is back on the home screen and the app goes to the background. Never on a level, the challenge or a result (`src/update.ts`, `src/main.tsx`).

## Duel links

`/c/?s=47&l=fr.de.it&n=REX` means 47 pairs, by REX, on a board that mixed French, German and Italian. The name is the one the player typed on the result, there only when there is one; whoever opens the link reads "REX got 47 pairs. your turn." A link names three languages at most. When the sender's badge wears more flags than those, `&f=en.ja` lists the others: only the link's picture shows them. It holds nothing else.

## Link previews

What a link shows where it is posted: one picture, 1200 × 630, drawn from the same dog tag as the game (`src/share/preview.ts`).

- **The game's address** shows `public/og/home.png`.
- **A duel link** shows the sender's own badge, with the name, the pairs and the flags of that badge, all carried by the link, then "are you a good boy?" and the score to beat. Cloudflare draws it on request at `/og/c.png?s=47&l=fr.de.it&n=REX` and keeps it. The duel page's share tags are rewritten for that link so they point to it (`worker/handler.ts`, `src/share/meta.ts`).
- **Served as plain files**, every duel link shows `public/og/barks.png`: the same question, on a badge with the twelve flags.
- X writes the link's title over the bottom left of the picture. So the logo sits bottom right, and the badge ends above the title.
- The stamp fonts have no Chinese, Japanese or emoji. A name written with those is left off the picture; the link still carries it.
- **After a change to the drawing**: `npm run assets`, then raise `PREVIEW_DRAWING` in `src/share/challenge.ts`. The pictures get a new address, so a place that kept the old one asks again.

## The handler's voice

The clips are plain MP3 files in `public/voice/<language>/<line>.mp3`, made once on a Mac. The game never calls a speech service.

`npm run voices` runs `scripts/voices/run.sh`. It needs `uv` and `ffmpeg`, and Apple Silicon.

1. Chatterbox Multilingual 0.1.7 speaks every line of `scripts/voices/lines.json` several times, in the timbre of `scripts/voices/reference.wav`.
2. Whisper listens to every take.
3. The best take of each line becomes the MP3. `report.json` lists what was heard and which clips could not be confirmed.

It only speaks again the lines whose text, reference or settings changed.

- **Change a line**: edit the vocabulary, run `node scripts/voices/lines.mjs` to refresh `lines.json`, then `npm run voices`.
- **After any clip changes**: raise the number in `VOICE_CACHE` (`src/audio/voice.ts`). Clips already heard are kept on the device under that name, and the ones kept under an earlier number are dropped.
- **Change the voice**: replace `reference.wav` with ten seconds of a voice you have the right to use, then `npm run voices`.
- **Free the disk**: the models and packages sit outside the project, about 19 GB. Delete `~/.cache/huggingface/hub/models--ResembleAI--chatterbox`, the Whisper and Kokoro folders next to it and `~/.pkuseg`, then run `uv cache clean`.

Without clips the game still plays: the question that is normally heard is shown in writing.

## Saved on the device

Languages, best score and time per level and per language learned, best barks run, sound choice and pup name, under `barks:v1`. "Reset progress" on the start screen erases it. The 18+ confirmation is never saved: it is asked at every launch, before any adult line is shown and before any sound.

## Not in the game

No account, no statistics, no camera or microphone. The only links out are the Kinkverse profile and the Good Boys Club boutique.
