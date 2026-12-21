import { createClient } from '@supabase/supabase-js'
import type { Backend, Item, Keepsake, Plan, Profile } from '../types'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string
export const sb = url && key ? createClient(url, key) : (null as never)
const BUCKET = 'moments'
const pub = (path: string) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl

type Row = { id: string; title: string; kind: Keepsake['kind']; vibe: Keepsake['vibe']; date_label: string; from_name?: string | null; end_text?: string | null; video_url: string | null; render_status: Keepsake['status']; share_id: string; keepsake_items?: { id: string; path: string; is_video: boolean; position: number; caption?: string }[] }
const toK = (r: Row): Keepsake => ({
  id: r.id, title: r.title, kind: r.kind, vibe: r.vibe, dateLabel: r.date_label, fromName: r.from_name ?? '', endText: r.end_text ?? '', videoUrl: r.video_url, status: r.render_status, shareId: r.share_id,
  items: (r.keepsake_items ?? []).sort((a, b) => a.position - b.position).map((i): Item => ({ id: i.id, src: pub(i.path), isVideo: i.is_video, caption: i.caption ?? '' })),
})
const SEL = '*, keepsake_items(id, path, is_video, position, caption)'

export const supa: Backend = {
  mode: 'supabase',
  async getUser() { const { data } = await sb.auth.getUser(); return data.user ? { id: data.user.id, email: data.user.email ?? '' } : null },
  onAuth(cb) {
    const { data } = sb.auth.onAuthStateChange((_e, s) => cb(s?.user ? { id: s.user.id, email: s.user.email ?? '' } : null))
    return () => data.subscription.unsubscribe()
  },
  async signUp(email, password) {
    const { data, error } = await sb.auth.signUp({ email, password })
    if (error) throw error
    if (!data.session) throw new Error('Email confirmation is still switched on in Supabase. Turn it off to sign up instantly.')
  },
  async signIn(email, password) {
    const { error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw error
  },
  async signInGoogle() { await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } }) },
  async signOut() { await sb.auth.signOut() },
  async deleteAccount() {
    const { error } = await sb.functions.invoke('delete-account', { body: {} })
    if (error) throw error
    await sb.auth.signOut()
  },
  async getProfile(): Promise<Profile> {
    const { data } = await sb.from('profiles').select('plan, films_left').maybeSingle()
    return { plan: (data?.plan ?? 'free') as Plan, filmsLeft: data?.films_left ?? 1 }
  },
  async list() {
    const { data, error } = await sb.from('keepsakes').select(SEL).order('created_at', { ascending: false })
    if (error) throw error
    return (data as Row[]).map(toK)
  },
  async save(k) {
    const u = await this.getUser(); if (!u) throw new Error('Please sign in')
    const { data: row, error } = await sb.from('keepsakes').insert({ user_id: u.id, title: k.title, kind: k.kind, vibe: k.vibe, date_label: k.date, from_name: k.from ?? '', end_text: k.endText ?? '' }).select().single()
    if (error) throw error
    const uploaded: string[] = []
    try {
      const rows = []
      for (let i = 0; i < k.items.length; i++) {
        const it = k.items[i]; if (!it.file) continue
        const ext = (it.file.name.split('.').pop() || 'bin').toLowerCase()
        const path = `${u.id}/${row.id}/${crypto.randomUUID()}.${ext}`
        const up = await sb.storage.from(BUCKET).upload(path, it.file, { contentType: it.file.type })
        if (up.error) throw up.error
        uploaded.push(path)
        rows.push({ keepsake_id: row.id, path, is_video: it.isVideo, position: i, caption: (it.caption ?? '').slice(0, 60) })
      }
      if (rows.length) { const r = await sb.from('keepsake_items').insert(rows); if (r.error) throw r.error }
    } catch (e) {
      // Do not leave a half-made keepsake behind (it would also use up a free account's one keepsake).
      if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded)
      await sb.from('keepsakes').delete().eq('id', row.id)
      throw e
    }
    const { data } = await sb.from('keepsakes').select(SEL).eq('id', row.id).single()
    return toK(data as Row)
  },
  async rename(id, title) { await sb.from('keepsakes').update({ title }).eq('id', id) },
  async remove(id) {
    const { data } = await sb.from('keepsake_items').select('path').eq('keepsake_id', id)
    if (data?.length) await sb.storage.from(BUCKET).remove(data.map((d) => d.path))
    await sb.from('keepsakes').delete().eq('id', id)
  },
  async getShared(shareId) {
    const { data } = await sb.rpc('get_shared', { p_share_id: shareId })
    return data ? toK(data as Row) : null
  },
  async checkout(plan) {
    const link = plan === 'pass' ? import.meta.env.VITE_WHOP_PASS_URL : import.meta.env.VITE_WHOP_PLUS_URL
    if (!link) throw new Error('Payments are not switched on yet')
    const u = await this.getUser()
    location.href = `${link}?metadata[user_id]=${u?.id ?? ''}`
    return 'redirect'
  },
  async startRender(id) {
    const { error } = await sb.functions.invoke('render', { body: { keepsake_id: id } })
    if (error) throw error
  },
  async renderStatus(id) {
    await sb.functions.invoke('render-status', { body: { keepsake_id: id } })
    const { data } = await sb.from('keepsakes').select(SEL).eq('id', id).single()
    return toK(data as Row)
  },
}
