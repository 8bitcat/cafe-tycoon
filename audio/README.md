# Cafe Tycoon audio

All sound effects and both music loops were made on our own machine with local AI models on 2026-12-14. Nothing is
bought, stock or cloud-generated, and no API keys were used. The scripts are in `D:\GamesProjects\ai-ljud\`:

- `gen_cafe_sfx.py` generates the effects (Stable Audio Open 1.0, three takes per sound).
- `gen_cafe_musik.py` generates the music (ACE-Step v1 3.5B, two takes per song, one process per song).
- `cafe_valj.py auto` scores the takes, trims, sets loop points and encodes; `cafe_valj.py kontroll` checks levels.
- `cafe_kedja.sh` runs effects and then music through the GPU job queue (`_lock/KO.md`, job-000003).

Raw takes, measurements (`ut-cafe/sfx/matt.json`) and the chosen takes (`ut-cafe/val.json`) are in `ai-ljud\ut-cafe\`.
A take is easy to swap with `cafe_valj.py koda <name>=<take>`.

**Total size:** about 2.0 MB (24 effects + 2 music loops). Peaks are at or below −0 dBFS; `kontroll` reported no
missing files and no warnings.

## Honest note

Nobody has listened to these files yet; the session that made them cannot hear audio. Takes were chosen from
measurements (length, onsets, silence share, level spread and, for music, how well the loop point matches).
Carl should listen before or after release. If a file is missing or fails to decode, `js/sound.js` falls back to the
old synth sound, so the game never goes silent or crashes.

## Licences

- **Effects:** Stable Audio Open 1.0 (`stabilityai/stable-audio-open-1.0`) under the Stability AI Community License.
  Commercial use is free below USD 1 M annual revenue, and the generated audio is ours.
- **Music:** ACE-Step v1 3.5B under Apache 2.0. The prompts ask for an original melody in a general café style and
  name no song, composer, artist or brand.

## Effects (`sfx/`)

| File | Game name (`js/sound.js`) | Take |
|---|---|---|
| anga | `steam` | 3 |
| anga_slinga | `anga` | 3 |
| bokstav | `tab` | 3 |
| brygg | `brew` | 3 |
| disk | `slide` | 1 |
| fel | `fel` | 1 |
| gava | `gift` | 3 |
| glad | `happy` | 1 |
| gradde | `spray` | 3 |
| hall | `pour` | 2 |
| hej | `chirp` | 2 |
| kanel | `sprinkle` | 3 |
| kassa | `register`, `cash` | 3 |
| klar | `ok` | 2 |
| klick | `click` | 2 |
| klocka | `bell`, `door` | 3 |
| kopp | `cup` | 1 |
| kvarn | `grind` | 1 |
| mynt | `coin`, `buy` | 2 |
| niva | `fanfare` | 2 |
| oppna | `open` | 3 |
| pump | `pump` | 1 |
| sur | `sad`, `miss` | 1 |
| tick | `tap` | 1 |

`anga_slinga` is the looping steam sound while milk is frothed (`LOOPS.anga`).

## Music (`music/`)

| File | Used for | Take | Loop |
|---|---|---|---|
| dag.m4a | the café day | 2 | 0–69.34 s, loop match 0.867 |
| kvall.m4a | the evening and the start screen | 1 | 0–48.00 s, loop match 0.698 |
