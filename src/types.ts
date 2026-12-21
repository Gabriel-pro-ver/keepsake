export type Kind = 'Film' | 'Slideshow' | 'Collection'
export type Vibe = 'Cozy' | 'Party' | 'Nostalgic' | 'Trailer'
export type Plan = 'free' | 'pass' | 'plus'
export interface Item { id: string; src: string; isVideo: boolean; caption?: string; file?: File }
export interface Keepsake {
  id: string; title: string; kind: Kind; vibe: Vibe; dateLabel: string
  items: Item[]; fromName?: string; endText?: string; videoUrl?: string | null; shareId?: string; status?: 'none' | 'rendering' | 'done' | 'failed'
}
export interface User { id: string; email: string }
export interface Profile { plan: Plan; filmsLeft: number }
export interface NewKeepsake { from?: string; endText?: string; title: string; kind: Kind; vibe: Vibe; date: string; items: Item[] }
export interface Backend {
  mode: 'local' | 'supabase'
  getUser(): Promise<User | null>
  onAuth(cb: (u: User | null) => void): () => void
  signUp(email: string, password: string): Promise<void>
  signIn(email: string, password: string): Promise<void>
  signInGoogle(): Promise<void>
  signOut(): Promise<void>
  deleteAccount(): Promise<void>
  getProfile(): Promise<Profile>
  list(): Promise<Keepsake[]>
  save(k: NewKeepsake): Promise<Keepsake>
  rename(id: string, title: string): Promise<void>
  remove(id: string): Promise<void>
  getShared(shareId: string): Promise<Keepsake | null>
  checkout(plan: Plan): Promise<'done' | 'redirect'>
  startRender(id: string): Promise<void>
  renderStatus(id: string): Promise<Keepsake>
}
