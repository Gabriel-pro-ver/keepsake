# Film brief: make the Keepsake film look cinematic and worth paying for

You are improving ONE file: `supabase/functions/render/timeline.ts`.
It is a pure function, `buildTimeline(input)`, that returns a Shotstack timeline. Everything else in this repo (website, login, payments, database) is handled elsewhere. Do not touch it.

## What the product is
People upload 10-30 photos or short clips from a celebration (this month: Christmas 2026). They pick a feeling (Cozy, Party, Nostalgic, Trailer), optionally add a title, a date, a "from" name and a caption per photo. They pay about $4.99 for an HD film. It must feel like a **movie trailer or a beautifully edited memory, not a slideshow**. If it looks like a default slideshow, nobody pays.

## The contract (do not change the shape)
Input: `FilmInput` (top of `timeline.ts`): `title, dateLabel, fromName, vibe, items[{url,isVideo,caption}], music?{url,bpm,firstBeatSec}`.
Output: `{ timeline, output, totalSeconds }`, where `timeline` and `output` go straight into Shotstack's Edit API `POST /render`.
Keep the function pure: no network, no secrets, no Deno or Node APIs. Keep the file self-contained.

## Hard rules
- Portrait 9:16, HD, MP4. Output length at most 60 seconds (`maxSeconds`). 4 seconds of ending is reserved.
- Between 1 and 40 items; photos of any shape (`fit: cover` or better). Videos must be muted (`volume: 0`) so the song is the only audio.
- With `music.bpm` set, **every cut must land on a beat** (cut lengths are whole beats). Without music, use the recipe's seconds.
- Every title, caption and name must stay readable on any photo (bright or dark). Never let text run off the screen. Handle very long names and captions.
- Empty fields (no date, no from name, no captions) must still look finished.
- Only use features Shotstack's Edit API really supports. Verify against https://shotstack.io/docs/api/ . Do not invent properties.
- Test in the **SANDBOX** only (`https://api.shotstack.io/edit/stage`). Never use a production key.

## Already confirmed to work in Shotstack (rendered successfully)
Title styles: `vogue, chunk, sketchy, blockbuster, subtitle`. Title sizes: `x-small, small, large, x-large`. Title positions: `center, bottom`.
Image effects: `zoomIn, zoomInSlow, slideRightSlow`. Filters: `boost, muted, contrast`. Transition: `fade`. Output `resolution: hd`, `aspectRatio: 9:16`.
Anything else (other transitions, luma mattes, `html` assets, overlays, speed ramps, letterbox bars, flashes, dips to black, color grading tricks) is fair game, but test it in the sandbox first.

## Ideas worth trying (you decide)
- A real trailer rhythm: slow open, build, a hit on a beat, a held final shot.
- A cinematic opening card and a warmer, more personal ending ("Merry Christmas, from ...").
- Letterbox bars, a subtle vignette or film grain overlay, flash or dip-to-black transitions on the big beats.
- Captions as lower-thirds that fit the style of each vibe.
- Different pacing per vibe: Cozy = slow and warm, Party = fast and bright, Nostalgic = soft and faded, Trailer = dramatic.
- Vary how long photos stay (hero shots longer) while still landing on beats.

## How to test
    node --experimental-strip-types scripts/film-preview.mjs                  # print the timeline JSON
    node --experimental-strip-types scripts/film-preview.mjs --vibe=Cozy      # try another look
    SHOTSTACK_API_KEY=<sandbox key> node --experimental-strip-types scripts/film-preview.mjs --render   # renders a sandbox film, prints the MP4 link

Edit `film/sample-input.json` to try other inputs: 1 photo, 40 photos, long names, no captions, videos, a real `music.url` with a real `bpm`.
Sandbox films carry a Shotstack watermark. That is expected.

## What to hand back
1. The full updated `timeline.ts`.
2. For each of the four vibes, the sandbox MP4 link of a render from `sample-input.json`.
3. A short list of anything you used that you were not sure Shotstack supports, and how you tested it.
4. Any edge case that still looks bad.

## Judge yourself with this
Would a person who just paid $4.99 send this to their family and feel proud? If it looks like a template slideshow, push further.
