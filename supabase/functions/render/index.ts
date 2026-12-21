// Starts a real HD film. Only runs for paid users with films left, and only for the caller's own keepsake.
// This file is plumbing. The LOOK of the film is in ./timeline.ts.
import { admin, cors, json, SHOTSTACK, shotstackHeaders, userFrom } from '../_shared/lib.ts'
import { buildTimeline, type FilmMusic } from './timeline.ts'

// Licensed songs: set MUSIC_COZY=<https url> and MUSIC_COZY_BPM=<number> (same for PARTY, NOSTALGIC, TRAILER).
function musicFor(vibe: string): FilmMusic | undefined {
  const key = vibe.toUpperCase()
  const url = Deno.env.get(`MUSIC_${key}`) ?? (vibe === 'Trailer' ? Deno.env.get('MUSIC_COZY') : undefined)
  if (!url) return undefined
  const bpm = Number(Deno.env.get(`MUSIC_${key}_BPM`) ?? Deno.env.get('MUSIC_COZY_BPM') ?? 0)
  return { url, bpm, firstBeatSec: Number(Deno.env.get(`MUSIC_${key}_OFFSET`) ?? 0) }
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
    music: musicFor(k.vibe),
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
