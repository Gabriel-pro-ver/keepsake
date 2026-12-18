// Whop tells us someone paid. We verify the signature, find the user, and unlock their plan.
// Signature scheme (Whop docs): HMAC-SHA256 of `${webhook-id}.${webhook-timestamp}.${raw body}`, base64, header `v1,<sig>`.
import { admin } from '../_shared/lib.ts'

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const same = (a: string, b: string) => a.length === b.length && [...a].reduce((x, c, i) => x | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0

Deno.serve(async (req) => {
  const secret = Deno.env.get('WHOP_WEBHOOK_SECRET')
  if (!secret) return new Response('webhook secret not set', { status: 503 })
  const raw = await req.text()
  const id = req.headers.get('webhook-id') ?? '', ts = req.headers.get('webhook-timestamp') ?? '', sigH = req.headers.get('webhook-signature') ?? ''
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return new Response('stale', { status: 400 })
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${raw}`)))
  const ok = sigH.split(' ').some((p) => same(p.replace(/^v1,/, ''), expected))
  if (!ok) return new Response('bad signature', { status: 401 })

  const evt = JSON.parse(raw)
  if (evt.type !== 'payment.succeeded') return new Response('ignored')
  const p = evt.data ?? {}
  const db = admin()

  // Which plan? Match the Whop plan/product ids you set as secrets.
  const ids = [p.plan?.id, p.plan_id, p.product?.id, p.product_id].filter(Boolean)
  const plan = ids.includes(Deno.env.get('WHOP_PLUS_ID')) ? 'plus' : ids.includes(Deno.env.get('WHOP_PASS_ID')) ? 'pass' : null
  if (!plan) { console.error('Unknown plan in payment', p.id, JSON.stringify(ids)); return new Response('unknown plan', { status: 202 }) }

  // Never grant the same payment twice (recorded only once the plan is known, so a wrong id can be retried).
  const { error: dup } = await db.from('payments').insert({ whop_payment_id: p.id })
  if (dup) return new Response('already handled')

  // Which user? Prefer the id we put in the checkout link, otherwise match by email.
  let userId: string | null = p.metadata?.user_id ?? null
  if (!userId) {
    const email = (p.user?.email ?? p.email ?? '').toLowerCase()
    if (email) { const { data } = await db.rpc('user_id_by_email', { p_email: email }); userId = data }
  }
  if (!userId) {
    console.error('No matching user for payment', p.id)
    await db.from('payments').delete().eq('whop_payment_id', p.id) // let Whop retry after the buyer signs up
    return new Response('no user', { status: 202 })
  }

  await db.rpc('grant_plan', { p_user: userId, p_plan: plan })
  return new Response('ok')
})
