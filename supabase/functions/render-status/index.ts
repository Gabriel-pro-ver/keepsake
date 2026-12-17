// Checks Shotstack and, when the film is done, copies the MP4 into our own storage so the link never expires.
import { admin, cors, json, SHOTSTACK, shotstackHeaders, userFrom } from '../_shared/lib.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const user = await userFrom(req); if (!user) return json({ error: 'Please sign in' }, 401)
  const { keepsake_id } = await req.json()
  const db = admin()
  const { data: k } = await db.from('keepsakes').select('id, render_id, render_status').eq('id', keepsake_id).eq('user_id', user.id).single()
  if (!k || k.render_status !== 'rendering' || !k.render_id) return json({ status: k?.render_status ?? 'none' })

  const res = await fetch(`${SHOTSTACK()}/render/${k.render_id}`, { headers: shotstackHeaders() })
  const s = (await res.json())?.response
  if (s?.status === 'done' && s.url) {
    const video = await fetch(s.url)
    const path = `${user.id}/${k.id}/film.mp4`
    const up = await db.storage.from('moments').upload(path, await video.arrayBuffer(), { contentType: 'video/mp4', upsert: true })
    if (up.error) return json({ status: 'rendering' })
    const url = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/moments/${path}`
    await db.from('keepsakes').update({ render_status: 'done', video_url: url }).eq('id', k.id)
    return json({ status: 'done' })
  }
  if (s?.status === 'failed') {
    await db.from('keepsakes').update({ render_status: 'failed' }).eq('id', k.id)
    await db.rpc('refund_film', { p_user: user.id })
    return json({ status: 'failed' })
  }
  return json({ status: 'rendering' })
})
