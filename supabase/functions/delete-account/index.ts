// Deletes the signed-in user's account: their photos in storage, then the login (which removes their keepsakes and profile).
import { admin, cors, json, userFrom } from '../_shared/lib.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const user = await userFrom(req); if (!user) return json({ error: 'Please sign in' }, 401)
  const db = admin()

  // Every photo path starts with the user's id, so list from their own keepsakes.
  const { data: ks } = await db.from('keepsakes').select('id').eq('user_id', user.id)
  const ids = (ks ?? []).map((k: { id: string }) => k.id)
  if (ids.length) {
    const { data: items } = await db.from('keepsake_items').select('path').in('keepsake_id', ids)
    const paths = (items ?? []).map((i: { path: string }) => i.path).filter((p: string) => p.startsWith(user.id + '/'))
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await db.storage.from('moments').remove(paths.slice(i, i + 100))
      if (error) { console.error('storage cleanup failed', error.message); return json({ error: 'Could not remove your photos. Nothing was deleted.' }, 500) }
    }
  }
  const { error } = await db.auth.admin.deleteUser(user.id)
  if (error) { console.error('delete user failed', error.message); return json({ error: 'Could not delete the account' }, 500) }
  return json({ ok: true })
})
