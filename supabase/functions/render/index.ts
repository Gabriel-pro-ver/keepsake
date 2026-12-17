// Starts a real HD film. Only runs for paid users with films left, and only for the caller's own keepsake.
import { admin, cors, json, SHOTSTACK, shotstackHeaders, userFrom } from '../_shared/lib.ts'

// The three looks. Tune these to change how Keepsake feels.
const RECIPES: Record<string, { seconds: number; filter?: string; zoom: string; music?: string }> = {
  Cozy: { seconds: 4, zoom: 'zoomInSlow', music: Deno.env.get('MUSIC_COZY') },
  Party: { seconds: 2.5, filter: 'boost', zoom: 'zoomIn', music: Deno.env.get('MUSIC_PARTY') },
  Nostalgic: { seconds: 4.5, filter: 'muted', zoom: 'slideRightSlow', music: Deno.env.get('MUSIC_NOSTALGIC') },
}
const MAX_SECONDS = 60

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const user = await userFrom(req); if (!user) return json({ error: 'Please sign in' }, 401)
  const { keepsake_id } = await req.json()
  const db = admin()

  const { data: k } = await db.from('keepsakes').select('*, keepsake_items(path, is_video, position)').eq('id', keepsake_id).eq('user_id', user.id).single()
  if (!k) return json({ error: 'Not found' }, 404)
  if (k.render_status === 'rendering') return json({ ok: true })
  if (k.render_status === 'done') return json({ ok: true })

  // Take one film from the user's allowance (atomic: only succeeds if they are paid and have films left).
  const { data: took } = await db.rpc('take_film', { p_user: user.id })
  if (!took) return json({ error: 'No films left. Get a pass to make more.' }, 402)

  const r = RECIPES[k.vibe] ?? RECIPES.Cozy
  const items = [...k.keepsake_items].sort((a: any, b: any) => a.position - b.position)
  const per = Math.max(1.5, Math.min(r.seconds, (MAX_SECONDS - 4) / Math.max(items.length, 1)))
  const base = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/moments/`
  const clips = items.map((it: any, i: number) => ({
    asset: it.is_video ? { type: 'video', src: base + it.path, volume: 0, trim: 0 } : { type: 'image', src: base + it.path },
    start: i * per, length: per, fit: 'cover',
    ...(it.is_video ? {} : { effect: r.zoom }),
    ...(r.filter ? { filter: r.filter } : {}),
    transition: { in: 'fade', out: 'fade' },
  }))
  const total = items.length * per
  const timeline: Record<string, unknown> = {
    background: '#1F1D1A',
    tracks: [
      { clips: [{ asset: { type: 'title', text: k.title, style: 'minimal', size: 'large' }, start: 0.4, length: 3, transition: { in: 'fade', out: 'fade' } }] },
      { clips },
    ],
  }
  if (r.music) timeline.soundtrack = { src: r.music, effect: 'fadeOut', volume: 0.8 }

  const res = await fetch(`${SHOTSTACK()}/render`, {
    method: 'POST', headers: shotstackHeaders(),
    body: JSON.stringify({ timeline, output: { format: 'mp4', resolution: 'hd', aspectRatio: '9:16' } }),
  })
  const out = await res.json()
  if (!res.ok || !out?.response?.id) {
    await db.rpc('refund_film', { p_user: user.id })
    return json({ error: 'Could not start the film. Your film was not used.' }, 502)
  }
  await db.from('keepsakes').update({ render_status: 'rendering', render_id: out.response.id }).eq('id', k.id)
  return json({ ok: true, seconds: total })
})
