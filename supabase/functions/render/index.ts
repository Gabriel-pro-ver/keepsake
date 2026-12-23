// Starts a real HD film. Only runs for paid users with films left, and only for the caller's own keepsake.
// This file is plumbing. The LOOK of the film is in ./timeline.ts.
import { admin, cors, json, SHOTSTACK, shotstackHeaders, userFrom } from '../_shared/lib.ts'
import { buildTimeline, type FilmMusic } from './timeline.ts'

// Licensed songs. Each style can have several; a keepsake always gets the same one (picked from its id).
// Best way: set MUSIC_<STYLE>_TRACKS to a JSON list, for example
//   MUSIC_PARTY_TRACKS=[{"url":"https://.../a.mp3","bpm":160,"offset":0.06,"volume":0.5},
//                       {"url":"https://.../b.mp3","bpm":125,"offset":4.87,"trim":4.87,"volume":0.75}]
//   offset = where the first beat is in the song file, trim = seconds to skip at the start (cuts a long intro).
// Older single-song secrets still work: MUSIC_<STYLE>, _BPM, _OFFSET, _TRIM, _VOLUME.
type Track = { url: string; bpm: number; offset: number; trim: number; volume?: number }

function tracksFor(vibe: string): Track[] {
  const key = vibe.toUpperCase()
  const list: Track[] = []
  const raw = Deno.env.get(`MUSIC_${key}_TRACKS`)
  if (raw) {
    try {
      const arr = JSON.parse(raw)
      for (const t of Array.isArray(arr) ? arr : []) {
        if (t && typeof t.url === 'string' && t.url.startsWith('https://')) {
          list.push({ url: t.url, bpm: Number(t.bpm) || 0, offset: Number(t.offset) || 0, trim: Number(t.trim) || 0,
            volume: t.volume === undefined ? undefined : Number(t.volume) })
        }
      }
    } catch (e) { console.error(`MUSIC_${key}_TRACKS is not valid JSON`, String(e)) }
  }
  if (!list.length) {
    const url = Deno.env.get(`MUSIC_${key}`)
    if (url) {
      const vol = Deno.env.get(`MUSIC_${key}_VOLUME`)
      list.push({ url, bpm: Number(Deno.env.get(`MUSIC_${key}_BPM`) ?? 0), offset: Number(Deno.env.get(`MUSIC_${key}_OFFSET`) ?? 0),
        trim: Number(Deno.env.get(`MUSIC_${key}_TRIM`) ?? 0), volume: vol ? Number(vol) : undefined })
    }
  }
  return list
}

function musicFor(vibe: string, seed: string): FilmMusic | undefined {
  const list = tracksFor(vibe)
  if (!list.length) return undefined
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const t = list[h % list.length]
  // After trimming, the first beat sits (offset - trim) seconds into the film.
  return { url: t.url, bpm: t.bpm, firstBeatSec: Math.max(0, t.offset - t.trim), trimSec: t.trim, volume: t.volume }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const user = await userFrom(req); if (!user) return json({ error: 'Please sign in' }, 401)
  const { keepsake_id } = await req.json()
  const db = admin()

  const { data: k } = await db.from('keepsakes').select('*, keepsake_items(path, is_video, position, caption)').eq('id', keepsake_id).eq('user_id', user.id).single()
  if (!k) return json({ error: 'Not found' }, 404)
  if (k.render_status === 'rendering' || k.render_status === 'done') return json({ ok: true })

  const { data: took } = await db.rpc('take_film', { p_user: user.id })
  if (!took) return json({ error: 'No films left. Get a pass to make more.' }, 402)

  const base = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/moments/`
  const items = [...k.keepsake_items].sort((a: any, b: any) => a.position - b.position)
  const film = buildTimeline({
    title: k.title, dateLabel: k.date_label ?? '', fromName: k.from_name ?? '', endText: k.end_text ?? '', vibe: k.vibe,
    items: items.map((it: any) => ({ url: base + it.path, isVideo: it.is_video, caption: it.caption ?? '' })),
    music: musicFor(k.vibe, String(k.id)),
  })

  const res = await fetch(`${SHOTSTACK()}/render`, {
    method: 'POST', headers: shotstackHeaders(),
    body: JSON.stringify({ timeline: film.timeline, output: film.output }),
  })
  const out = await res.json()
  if (!res.ok || !out?.response?.id) {
    console.error('Shotstack refused', res.status, JSON.stringify(out))
    await db.rpc('refund_film', { p_user: user.id })
    return json({ error: 'Could not start the film. Your film was not used.' }, 502)
  }
  await db.from('keepsakes').update({ render_status: 'rendering', render_id: out.response.id }).eq('id', k.id)
  return json({ ok: true, seconds: film.totalSeconds })
})
