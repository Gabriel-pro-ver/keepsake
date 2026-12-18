// Build a film from film/sample-input.json using supabase/functions/render/timeline.ts.
//   node --experimental-strip-types scripts/film-preview.mjs              -> prints the timeline JSON
//   SHOTSTACK_API_KEY=... node --experimental-strip-types scripts/film-preview.mjs --render   -> renders a SANDBOX film and prints its URL
//   Optional: --vibe=Cozy  --input=path/to/other.json
import { readFileSync } from 'node:fs'
import { buildTimeline } from '../supabase/functions/render/timeline.ts'

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]
const input = JSON.parse(readFileSync(arg('input') ?? new URL('../film/sample-input.json', import.meta.url), 'utf8'))
if (arg('vibe')) input.vibe = arg('vibe')
if (!input.music?.url) delete input.music // no song yet
const film = buildTimeline(input)
console.log(JSON.stringify({ timeline: film.timeline, output: film.output }, null, 2))
console.error(`\n${film.totalSeconds.toFixed(1)} seconds, ${input.items.length} photos, vibe ${input.vibe}`)

if (process.argv.includes('--render')) {
  const key = process.env.SHOTSTACK_API_KEY
  if (!key) { console.error('Set SHOTSTACK_API_KEY to your SANDBOX key'); process.exit(1) }
  const base = 'https://api.shotstack.io/edit/stage' // sandbox only, never production
  const h = { 'x-api-key': key, 'content-type': 'application/json' }
  const start = await fetch(`${base}/render`, { method: 'POST', headers: h, body: JSON.stringify({ timeline: film.timeline, output: film.output }) })
  const sj = await start.json()
  if (!start.ok) { console.error('Shotstack said no:', JSON.stringify(sj)); process.exit(1) }
  const id = sj.response.id
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 4000))
    const s = (await (await fetch(`${base}/render/${id}`, { headers: h })).json()).response
    if (s.status === 'done') { console.error('DONE:', s.url); break }
    if (s.status === 'failed') { console.error('FAILED:', s.error); process.exit(1) }
  }
}
