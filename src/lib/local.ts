import type { Backend, Keepsake, Plan, Profile, User } from '../types'
// Local mode: no accounts, everything in memory + localStorage. Used when Supabase env vars are missing.
const D = (k: string, i: number) => ({ id: k + i, src: `/demo/${k}.svg`, isVideo: false })
const seed: Keepsake[] = [
  { id: 'a', title: 'Christmas Eve at Home', kind: 'Film', vibe: 'Cozy', dateLabel: 'Dec 24, 2025', items: ['window', 'tree', 'cocoa', 'gifts'].map(D), shareId: 'a' },
  { id: 'b', title: 'Baking with Mom', kind: 'Slideshow', vibe: 'Nostalgic', dateLabel: 'Dec 13, 2025', items: ['baking', 'cocoa', 'window'].map(D), shareId: 'b' },
  { id: 'c', title: 'First Snow', kind: 'Collection', vibe: 'Cozy', dateLabel: 'Nov 30, 2025', items: ['snow', 'tree', 'cocoa', 'window', 'gifts'].map(D), shareId: 'c' },
]
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T } catch { return d } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ } }
let mem: Keepsake[] = read('ks.items', seed)
const subs = new Set<(u: User | null) => void>()
let user: User | null = read('ks.user', null)
let plan: Plan = read('ks.plan', 'free')
export const local: Backend = {
  mode: 'local',
  async getUser() { return user },
  onAuth(cb) { subs.add(cb); return () => subs.delete(cb) },
  async signUp(email: string, _pw: string) { user = { id: 'local', email }; write('ks.user', user); subs.forEach((f) => f(user)) },
  async signIn(email) { await this.signUp(email, '') },
  async signInGoogle() { await this.signUp('you@example.com', '') },
  async signOut() { user = null; write('ks.user', null); subs.forEach((f) => f(null)) },
  async deleteAccount() { user = null; mem = []; plan = 'free'; write('ks.user', null); write('ks.items', []); write('ks.plan', 'free'); subs.forEach((f) => f(null)) },
  async getProfile(): Promise<Profile> { return { plan, filmsLeft: plan === 'free' ? 1 : 5 } },
  async list() { return mem },
  async save(k) {
    const id = 'k' + Date.now()
    const s: Keepsake = { id, title: k.title, kind: k.kind, vibe: k.vibe, dateLabel: k.date, fromName: k.from, endText: k.endText, items: k.items.map(({ id, src, isVideo, caption }) => ({ id, src, isVideo, caption })), shareId: id }
    mem = [s, ...mem]; write('ks.items', mem.filter((m) => !m.items.some((i) => i.src.startsWith('blob:')))); return s
  },
  async rename(id, title) { mem = mem.map((m) => (m.id === id ? { ...m, title } : m)); write('ks.items', mem) },
  async remove(id) { mem = mem.filter((m) => m.id !== id); write('ks.items', mem) },
  async getShared(id) { return mem.find((m) => m.shareId === id) ?? null },
  async checkout(p) { plan = p; write('ks.plan', p); return 'done' },
  async startRender() { throw new Error('Real films need the Supabase backend') },
  async renderStatus(id) { return mem.find((m) => m.id === id)! },
}
