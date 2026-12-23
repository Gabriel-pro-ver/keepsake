import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { backend } from './lib/backend'
import { ACTIVE_THEME, THEMES } from './theme'
import type { Item, Keepsake, Kind, Plan, Profile, User, Vibe } from './types'
import { Grid, Lightbox, Stage } from './screens/Viewer'
import { Legal } from './screens/Legal'

type Screen = 'onboard' | 'home' | 'upload' | 'custom' | 'making' | 'result' | 'shared' | 'vault' | 'signup' | 'paywall' | 'profile' | 'legal'
const demo = (k: string, i: number): Item => ({ id: k + i, src: `/demo/${k}.svg`, isVideo: false })
const STATUS = ['Gathering your moments', 'Finding the good light', 'Adding a little magic', 'Tying the ribbon', 'Almost ready']
const OB = [
  { img: '/demo/gifts.svg', title: 'Add your moments', sub: 'Photos and videos from the day. Even the blurry ones.', cta: 'Next' },
  { img: '/demo/window.svg', title: 'We make the film', sub: 'Pick a feeling and we put it all together. No editing.', cta: 'Next' },
  { img: '/demo/tree.svg', title: 'Keep it forever', sub: 'Every film lives in your vault, ready for next year.', cta: 'Get started' },
]
const KINDS: [Kind, string, string][] = [
  ['Film', 'Music-video feel, plays like a memory', '/demo/window.svg'],
  ['Slideshow', 'One moment at a time, swipe through', '/demo/cocoa.svg'],
  ['Collection', 'All of it, laid out like a photo book', '/demo/snow.svg'],
]
const Back = ({ onClick }: { onClick: () => void }) => <button className="round" aria-label="Back" onClick={onClick}>←</button>
const err = (e: unknown) => {
  const m = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : ''
  if (m.includes('free_limit')) return 'Free accounts keep one keepsake. Get a pass to keep more.'
  return m || 'Something went wrong'
}

export default function App() {
  const sharedId = useMemo(() => location.pathname.match(/^\/s\/([\w-]+)/)?.[1] ?? null, [])
  const theme = THEMES[ACTIVE_THEME] || THEMES.Christmas
  const [screen, setScreen] = useState<Screen>(sharedId ? 'shared' : localStorage.getItem('ks.seen') ? 'home' : 'onboard')
  const [ob, setOb] = useState(0)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile>({ plan: 'free', filmsLeft: 1 })
  const [vault, setVault] = useState<Keepsake[]>([])
  const [filter, setFilter] = useState('All')
  const [items, setItems] = useState<Item[]>([])
  const [name, setName] = useState(''); const [date, setDate] = useState(''); const [from, setFrom] = useState('')
  const [ending, setEnding] = useState<'Merry Christmas' | 'Happy New Year' | 'custom'>('Merry Christmas'); const [endCustom, setEndCustom] = useState('')
  const [kind, setKind] = useState<Kind>('Film'); const [vibe, setVibe] = useState<Vibe>('Cozy')
  const [cur, setCur] = useState<Keepsake | null>(null)
  const [saved, setSaved] = useState(false)
  const [prog, setProg] = useState(0)
  const [toast, setToast] = useState(''); const [sparkle, setSparkle] = useState(false)
  const [sheet, setSheet] = useState<null | 'menu' | 'rename' | 'delete' | 'share' | 'account'>(null)
  const [target, setTarget] = useState<Keepsake | null>(null); const [draft, setDraft] = useState('')
  const [lb, setLb] = useState<number | null>(null)
  const [after, setAfter] = useState<'profile' | 'save' | 'pay' | 'result' | 'home'>('home')
  const [login, setLogin] = useState(false); const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [plan, setPlan] = useState<Plan>('pass'); const [busy, setBusy] = useState(false)
  const sx = useRef<number | null>(null); const tt = useRef<number>(0)
  const paid = profile.plan !== 'free'
  const say = useCallback((m: string) => { setToast(m); clearTimeout(tt.current); tt.current = window.setTimeout(() => setToast(''), 2800) }, [])
  const go = (s: Screen) => { setScreen(s); setSheet(null); setLb(null) }

  const refresh = useCallback(async () => {
    try { setVault(await backend.list()); setProfile(await backend.getProfile()) } catch (e) { say(err(e)) }
  }, [say])
  useEffect(() => { backend.getUser().then(setUser); return backend.onAuth(setUser) }, [])
  useEffect(() => { if (user) refresh() }, [user, refresh])
  useEffect(() => { if (backend.mode === 'local') refresh() }, [refresh])
  useEffect(() => { // someone opened a family link
    if (!sharedId) return
    backend.getShared(sharedId).then((k) => (k ? setCur(k) : say('This link is no longer available')))
  }, [sharedId, say])
  useEffect(() => { // fake-progress screen
    if (screen !== 'making') return
    setProg(0); const t0 = Date.now()
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / 5000); setProg(p)
      if (p >= 1) { clearInterval(t); setSaved(false); go('result') }
    }, 100)
    return () => clearInterval(t)
  }, [screen])

  const startOver = () => {
    if (!paid && (vault.length >= 1) && backend.mode === 'supabase') { setAfter('home'); return go('paywall') }
    setItems([]); setName(''); setDate(''); setFrom(''); setEnding('Merry Christmas'); setEndCustom(''); setKind('Film'); setVibe('Cozy'); go('upload')
  }
  const move = (i: number, d: number) => setItems((a) => { const b = a.slice(), j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b })
  const addFiles = (fl: FileList | null) => {
    const add = Array.from(fl ?? []).map((f, i): Item => ({ id: `${Date.now()}-${i}`, src: URL.createObjectURL(f), isVideo: f.type.startsWith('video'), file: f }))
    setItems((a) => a.concat(add))
  }
  const make = () => {
    const d = date ? new Date(date + 'T12:00') : new Date()
    setCur({ id: 'draft', fromName: from.trim(), endText: ending === 'custom' ? (endCustom.trim() || 'Merry Christmas') : ending, title: name.trim() || 'Christmas at Grandma\u2019s', kind, vibe, items: items.slice(), dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) })
    go('making')
  }
  const keep = async () => {
    if (!cur) return; setBusy(true)
    try {
      const k = await backend.save({ from: cur.fromName, title: cur.title, kind: cur.kind, vibe: cur.vibe, date: cur.dateLabel, endText: cur.endText, items: cur.items })
      setCur(k); setSaved(true); setSparkle(true); say('Kept forever, in your vault'); setTimeout(() => setSparkle(false), 1400)
      await refresh()
    } catch (e) { say(err(e)) } finally { setBusy(false) }
  }
  const onSave = () => {
    if (saved) return go('vault')
    if (!user) { setAfter('save'); setLogin(false); return go('signup') }
    keep()
  }
  const renderHD = async () => {
    if (!cur) return
    if (cur.videoUrl) { window.open(cur.videoUrl, '_blank'); return }
    if (cur.kind !== 'Film') return say('Slideshows and collections are shared with the link')
    if (!saved || cur.id === 'draft') return say('Save it to your vault first')
    try {
      setBusy(true); say('Making your HD film. This takes a minute or two')
      await backend.startRender(cur.id)
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 5000))
        const k = await backend.renderStatus(cur.id)
        if (k.status === 'done') { setCur(k); say('Your film is ready'); refresh(); break }
        if (k.status === 'failed') { say('That one did not work. Try again'); break }
      }
    } catch (e) { say(err(e)) } finally { setBusy(false) }
  }
  const download = () => { if (!paid) { setAfter('result'); go('paywall') } else renderHD() }
  const auth = async () => {
    setBusy(true)
    try {
      if (login) await backend.signIn(email, pw); else await backend.signUp(email, pw)
      const nextScreen = after === 'save' ? 'result' : after === 'pay' ? 'paywall' : 'profile'
      go(nextScreen); setPw('')
      if (after === 'save') setTimeout(keep, 50)
    } catch (e) { say(err(e)) } finally { setBusy(false) }
  }
  const pay = async () => {
    if (!user) { setAfter('pay'); return go('signup') }
    try { const r = await backend.checkout(plan); if (r === 'done') { await refresh(); say('You\u2019re in. No real payment was taken'); go(after === 'result' ? 'result' : 'home') } } catch (e) { say(err(e)) }
  }

  const filtered = vault.filter((v) => filter === 'All' || v.kind + 's' === filter)
  const meta = (k: Keepsake) => [k.kind, k.kind === 'Collection' ? null : k.vibe, k.dateLabel].filter(Boolean).join(' \u00b7 ')
  const showNav = screen === 'home' || screen === 'vault' || screen === 'result'
  const Viewer = (cur && (screen === 'result' || screen === 'shared')) ? (
    <div className="scroll">
      {screen === 'shared' && <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--mute)' }}>Someone saved this moment for you</div>}
      <div style={{ textAlign: 'center' }}><h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15 }}>{cur.title}</h1><div style={{ marginTop: 6, fontSize: 13, color: 'var(--mute)' }}>{meta(cur)}</div></div>
      {screen === 'result' && !paid && !cur.videoUrl && <div className="mark">Free preview · made with Keepsake</div>}
      {cur.kind === 'Collection' ? <Grid k={cur} onOpen={setLb} /> : <Stage key={cur.id + (cur.videoUrl ?? '')} k={cur} />}
      {screen === 'result' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn" disabled={busy} onClick={onSave}>{saved ? 'Saved \u2022 open vault' : 'Save to vault'}</button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn2" onClick={() => saved ? setSheet('share') : say('Save it first, then share')}>Share</button>
            <button className="btn2" disabled={busy} onClick={download}>{cur.videoUrl ? 'Download film' : 'Download in HD'}</button>
          </div>
          <button className="link" onClick={startOver}>Start over</button>
        </div>
      ) : <button className="btn" onClick={() => { location.href = '/' }}>Make your own</button>}
    </div>
  ) : null

  return (
    <div className="app">
      {screen === 'onboard' && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: '12px 24px calc(20px + env(safe-area-inset-bottom))', gap: 'clamp(10px, 2.6dvh, 22px)' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="link" onClick={() => { localStorage.setItem('ks.seen', '1'); go('home') }}>Skip</button></div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 'clamp(12px, 3dvh, 28px)', textAlign: 'center', touchAction: 'pan-y', minHeight: 0 }}
            onPointerDown={(e) => (sx.current = e.clientX)}
            onPointerUp={(e) => { const d = e.clientX - (sx.current ?? e.clientX); if (Math.abs(d) > 40) setOb((o) => Math.max(0, Math.min(2, o + (d < 0 ? 1 : -1)))) }}>
            <img src={OB[ob].img} alt="" draggable={false} style={{ width: '100%', height: 'clamp(150px, 40dvh, 400px)', flexShrink: 1, minHeight: 0, objectFit: 'cover', borderRadius: '180px 180px 28px 28px', boxShadow: '0 16px 36px rgba(31,29,26,.18)' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><h1 style={{ margin: 0, fontSize: 'clamp(26px, 8vw, 32px)' }}>{OB[ob].title}</h1><p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--mute)' }}>{OB[ob].sub}</p></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>{OB.map((_, i) => <div key={i} style={{ width: i === ob ? 24 : 8, height: 8, borderRadius: 99, background: i === ob ? 'var(--main)' : '#DDD5C6', transition: 'width .3s' }} />)}</div>
          <button className="btn" onClick={() => { if (ob < 2) setOb(ob + 1); else { localStorage.setItem('ks.seen', '1'); go('home') } }}>{OB[ob].cta}</button>
        </div>
      )}

      {(screen === 'home' || screen === 'vault') && <button className="round" aria-label="Profile" style={{ position: 'absolute', zIndex: 10, top: 18, right: 16 }} onClick={() => go('profile')}>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.5-6 8-6s7 1.5 8 6" /></svg></button>}

      {screen === 'home' && (
        <div className="scroll" style={{ position: 'relative', paddingTop: 28 }}>
          <div className="serif" style={{ fontStyle: 'italic', fontSize: 21, color: 'var(--main)', textAlign: 'center' }}>Keepsake</div>
          <h1 style={{ margin: 0, fontSize: 'clamp(28px, 9.5vw, 38px)', lineHeight: 1.1, textAlign: 'center' }}>Your moments, made into a film</h1>
          <Stage k={{ id: 'hero', title: '', kind: 'Film', vibe: 'Cozy', dateLabel: '', items: ['tree', 'window', 'snow', 'cocoa'].map(demo) }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, textAlign: 'center' }}>
            {['Upload', 'Choose', 'Keep'].map((t, i) => <div key={t}><div className="serif" style={{ fontStyle: 'italic', fontSize: 22, color: 'var(--accent)' }}>{i + 1}</div><div style={{ fontSize: 13, fontWeight: 500 }}>{t}</div></div>)}
          </div>
          <button className="btn" style={{ position: 'sticky', bottom: 4, zIndex: 5, boxShadow: '0 8px 20px rgba(31,29,26,.22)' }} onClick={startOver}>Create a keepsake</button>
          {theme.snow && Array.from({ length: 14 }, (_, i) => <div key={i} className="snow" aria-hidden="true" style={{ left: (i * 29) % 360, width: 4 + (i % 3), height: 4 + (i % 3), animationDuration: `${9 + (i % 6)}s`, animationDelay: `${-i * 1.3}s` }} />)}
        </div>
      )}

      {screen === 'upload' && (<>
        <div style={{ padding: '16px 16px 0' }}><Back onClick={() => go('home')} /></div>
        <div className="scroll">
          <h1 style={{ margin: 0, fontSize: 31 }}>Add your moments</h1>
          <label className="card" style={{ position: 'relative', minHeight: 148, flexShrink: 0, border: '1.5px dashed var(--accent)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#1F1D1A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="4" /><path d="M12 9v7M8.5 12.5h7" /></svg>
            <span style={{ fontWeight: 600, fontSize: 15 }}>Tap to add photos and videos</span>
            <span style={{ fontSize: 13, color: 'var(--mute)' }}>The blurry ones count too</span>
            <input type="file" multiple accept="image/*,video/*" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
          </label>
          {!items.length && <button className="link" style={{ color: 'var(--main)', textDecoration: 'underline' }} onClick={() => setItems(['tree', 'window', 'baking', 'cocoa', 'gifts', 'snow'].map(demo))}>Or try it with our photos</button>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
            {items.map((t, i) => (
              <div key={t.id} className="card" style={{ borderRadius: 18 }}>
                {t.isVideo ? <video src={t.src} muted playsInline style={{ display: 'block', width: '100%', height: 150, objectFit: 'cover' }} /> : <img src={t.src} alt="" style={{ display: 'block', width: '100%', height: 150, objectFit: 'cover' }} />}
                <input aria-label="Caption for this photo" maxLength={60} value={t.caption ?? ''} placeholder="Add a caption" onChange={(e) => setItems((a) => a.map((x) => (x.id === t.id ? { ...x, caption: e.target.value } : x)))}
                  style={{ width: '100%', height: 40, border: 0, borderTop: '1px solid #ECE6DA', padding: '0 12px', fontSize: 13, background: '#fff', outline: 'none' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <button style={{ width: 48, height: 44, border: 0, background: 'none' }} aria-label="Move earlier" onClick={() => move(i, -1)}>←</button>
                  <button style={{ minWidth: 48, height: 44, border: 0, background: 'none', fontSize: 12, fontWeight: 500, color: 'var(--accent2)' }} onClick={() => setItems(items.filter((x) => x.id !== t.id))}>Remove</button>
                  <button style={{ width: 48, height: 44, border: 0, background: 'none' }} aria-label="Move later" onClick={() => move(i, 1)}>→</button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="foot"><div style={{ fontSize: 13, color: 'var(--mute)', textAlign: 'center' }}>{items.length === 0 ? 'Nothing added yet' : items.length === 1 ? '1 moment added' : `${items.length} moments added`}</div>
          <button className="btn" disabled={!items.length} onClick={() => go('custom')}>Continue</button></div>
      </>)}

      {screen === 'custom' && (<>
        <div style={{ padding: '16px 16px 0' }}><Back onClick={() => go('upload')} /></div>
        <div className="scroll" style={{ gap: 22 }}>
          <h1 style={{ margin: 0, fontSize: 31 }}>Make it yours</h1>
          <label className="field">Name this moment<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Christmas at Grandma's" /></label>
          <label className="field">Who is it from? (for the ending)<input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="The Okafors" /></label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 500 }}>How should it end?</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {([['Merry Christmas', 'Merry Christmas'], ['Happy New Year', 'Happy New Year'], ['custom', 'Write my own']] as const).map(([v, label]) => <button key={v} className={'chip' + (ending === v ? ' on' : '')} onClick={() => setEnding(v)}>{label}</button>)}
            </div>
            {ending === 'custom' && <input className="field-input" maxLength={28} value={endCustom} onChange={(e) => setEndCustom(e.target.value)} placeholder="Happy birthday, Mum" aria-label="Your ending message" style={{ minHeight: 48, borderRadius: 14, border: '1px solid #DDD5C6', padding: '0 14px', fontSize: 16, background: '#fff' }} />}
          </div>
          <label className="field">Date (if you like)<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 500 }}>What should it be?</div>
            {KINDS.map(([k, sub, img]) => (
              <button key={k} onClick={() => setKind(k)} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 10, textAlign: 'left', border: `2px solid ${kind === k ? 'var(--main)' : 'transparent'}` }}>
                <img src={img} alt="" style={{ width: 62, height: 62, borderRadius: 14, objectFit: 'cover' }} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}><span className="serif" style={{ fontSize: 19 }}>{k}</span><span style={{ fontSize: 12, color: 'var(--mute)' }}>{sub}</span></span>
              </button>))}
          </div>
          {kind !== 'Collection' && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 500 }}>Pick a feeling</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>{(['Cozy', 'Party', 'Nostalgic', 'Trailer'] as Vibe[]).map((v) => <button key={v} className={'chip' + (vibe === v ? ' on' : '')} onClick={() => setVibe(v)}>{v}</button>)}</div>
          </div>}
        </div>
        <div className="foot"><button className="btn" onClick={make}>Make it</button></div>
      </>)}

      {screen === 'making' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30, padding: 24, background: 'var(--main)', color: '#FAF7F2' }}>
          <div style={{ position: 'relative', width: 300, height: 330 }}>
            {[[10, 30, -9], [150, 0, 7], [30, 175, 6], [160, 155, -6]].map(([x, y, r], i) => { const src = items.length ? items : ['tree', 'cocoa', 'window', 'gifts'].map(demo); const it = src[i % src.length]; const k = 1 - prog
              return <div key={i} style={{ position: 'absolute', left: x * k + 60 * prog, top: y * k + 65 * prog, width: 135 + 45 * prog, height: 155 + 45 * prog, borderRadius: 18, border: '4px solid #FAF7F2', transform: `rotate(${r * k}deg)`, background: it.isVideo ? 'var(--accent)' : `center / cover url(${it.src})`, boxShadow: '0 10px 24px rgba(0,0,0,.25)', animation: `drift ${3 + i * 0.5}s ease-in-out infinite` }} /> })}
          </div>
          <div className="serif" style={{ fontStyle: 'italic', fontSize: 26, textAlign: 'center' }} aria-live="polite">{STATUS[Math.min(4, Math.floor(prog * 5))]}</div>
          <div style={{ width: 220, height: 5, borderRadius: 9, background: 'rgba(250,247,242,.2)', overflow: 'hidden' }}><div style={{ height: '100%', width: `${prog * 100}%`, background: 'var(--accent)' }} /></div>
          <button className="btn2" style={{ width: 'auto', padding: '0 28px', background: 'transparent', color: '#FAF7F2', borderColor: 'rgba(250,247,242,.4)' }} onClick={() => go('custom')}>Cancel</button>
        </div>
      )}

      {Viewer}

      {screen === 'vault' && (
        <div className="scroll" style={{ paddingTop: 32 }}>
          <h1 style={{ margin: 0, fontSize: 31 }}>Your vault</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{['All', 'Films', 'Slideshows', 'Collections'].map((f) => <button key={f} className={'chip' + (filter === f ? ' on' : '')} onClick={() => setFilter(f)}>{f}</button>)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 14 }}>
            {filtered.map((v) => { const f = v.items[0]; return (
              <div key={v.id} className="card">
                <button style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'none', textAlign: 'left' }} onClick={() => { setCur(v); setSaved(true); go('result') }}>
                  {f && (f.isVideo ? <video src={f.src} muted playsInline style={{ display: 'block', width: '100%', height: 190, objectFit: 'cover' }} /> : <img src={f.src} alt="" style={{ display: 'block', width: '100%', height: 190, objectFit: 'cover' }} />)}
                  <span className="serif" style={{ display: 'block', padding: '10px 12px 0', fontSize: 16, lineHeight: 1.2 }}>{v.title}</span>
                  <span style={{ display: 'block', padding: '4px 12px 0', fontSize: 11, color: 'var(--mute)' }}>{v.kind} · {v.dateLabel}</span>
                </button>
                <button style={{ width: '100%', height: 44, border: 0, background: 'none', fontSize: 12, fontWeight: 500, color: 'var(--main)' }} onClick={() => { setTarget(v); setSheet('menu') }}>Options</button>
              </div>) })}
          </div>
          {vault.length === 0 && <div style={{ padding: '48px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
            <div className="serif" style={{ fontStyle: 'italic', fontSize: 24 }}>Nothing here yet</div>
            <div style={{ fontSize: 14, color: 'var(--mute)' }}>The first one is always the one you'll love most.</div>
            <button className="btn" style={{ width: 'auto', padding: '0 26px' }} onClick={startOver}>Create a keepsake</button></div>}
        </div>
      )}

      {screen === 'signup' && (
        <div className="scroll" style={{ justifyContent: 'safe center', paddingTop: 72 }}>
          <div style={{ position: 'absolute', top: 16, left: 16 }}><Back onClick={() => go(after === 'save' ? 'result' : 'profile')} /></div>
          <h1 style={{ margin: 0, fontSize: 33, lineHeight: 1.15, textAlign: 'center' }}>{login ? 'Welcome back' : after === 'save' ? 'Keep this forever' : 'Create your account'}</h1>
          <p style={{ margin: '0 0 8px', fontSize: 14, color: 'var(--mute)', textAlign: 'center' }}>{login ? 'Your moments are waiting.' : 'A free account keeps it safe in your vault.'}</p>
          <label className="field">Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
          <label className="field">Password<input type="password" autoComplete={login ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" /></label>
          <button className="btn" disabled={busy || !email || pw.length < 8} onClick={auth}>{login ? 'Log in' : 'Create free account'}</button>
          <button className="link" style={{ color: 'var(--main)' }} onClick={() => setLogin(!login)}>{login ? 'New here? Create an account' : 'I already have an account'}</button>
          <button className="link" style={{ fontSize: 12 }} onClick={() => go('legal')}>By continuing you agree to our Privacy and Terms</button>
        </div>
      )}

      {screen === 'paywall' && (
        <div className="scroll">
          <div><button className="round" aria-label="Close" onClick={() => go(after === 'result' ? 'result' : after === 'profile' ? 'profile' : 'home')}>×</button></div>
          <h1 style={{ margin: 0, fontSize: 33, lineHeight: 1.15, textAlign: 'center' }}>Keep it in full</h1>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--mute)', textAlign: 'center' }}>No watermark, in HD, yours to send to everyone.</p>
          {([['pass', 'Christmas Pass', '$4.99', '5 keepsakes\nNo watermark\nHD downloads\nPay once'], ['plus', 'Keepsake Plus', '$29 / year', 'More films every year\nBigger vault\nEvery occasion']] as [Plan, string, string, string][]).map(([id, l, p, s]) => (
            <button key={id} className="card" onClick={() => setPlan(id)} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 20, textAlign: 'left', border: `2px solid ${plan === id ? 'var(--main)' : 'transparent'}` }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><span className="serif" style={{ fontSize: 21 }}>{l}</span><span style={{ fontSize: 17, fontWeight: 600 }}>{p}</span></span>
              <span style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--mute)', whiteSpace: 'pre-line' }}>{s}</span>
            </button>))}
          {backend.mode === 'supabase' && <p style={{ margin: 0, fontSize: 12, color: 'var(--mute)', textAlign: 'center' }}>Please pay with the same email you signed up with{user ? ` (${user.email})` : ''}.</p>}
          <button className="btn" onClick={pay}>{plan === 'pass' ? 'Get the Christmas Pass' : 'Get Keepsake Plus'}</button>
          <button className="link" onClick={() => go(after === 'result' ? 'result' : after === 'profile' ? 'profile' : 'home')}>Maybe later</button>
        </div>
      )}

      {screen === 'profile' && (
        <div className="scroll" style={{ paddingTop: 16 }}>
          <div><Back onClick={() => go('home')} /></div>
          <h1 style={{ margin: 0, fontSize: 31 }}>{user ? 'Your profile' : 'Hello, guest'}</h1>
          {user && <div style={{ fontSize: 13, color: 'var(--mute)' }}>{user.email}</div>}
          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontSize: 12, color: 'var(--mute)' }}>Your plan</span><span className="serif" style={{ fontSize: 23 }}>{profile.plan === 'free' ? 'Free' : profile.plan === 'pass' ? 'Christmas Pass' : 'Keepsake Plus'}</span><span style={{ fontSize: 13, color: 'var(--mute)' }}>{paid ? `${profile.filmsLeft} HD films left` : '1 keepsake, free preview'}</span></div>
          <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontSize: 12, color: 'var(--mute)' }}>In your vault</span><span className="serif" style={{ fontSize: 23 }}>{vault.length === 1 ? '1 keepsake' : `${vault.length} keepsakes`}</span></div>
          {!paid && <button className="btn" onClick={() => { setAfter('profile'); go('paywall') }}>See plans</button>}
          <button className="btn2" onClick={async () => { if (user) { await backend.signOut(); setUser(null); setVault([]); setProfile({ plan: 'free', filmsLeft: 1 }); say('Logged out') } else { setAfter('profile'); go('signup') } }}>{user ? 'Log out' : 'Sign up or log in'}</button>
          <button className="link" onClick={() => { setOb(0); go('onboard') }}>See the intro again</button>
          <button className="link" onClick={() => go('legal')}>Privacy and Terms</button>
          {user && <button className="link" style={{ color: 'var(--accent2)' }} onClick={() => setSheet('account')}>Delete my account</button>}
        </div>
      )}

      {screen === 'legal' && (
        <div className="scroll" style={{ paddingTop: 16 }}>
          <div><Back onClick={() => go('profile')} /></div>
          <Legal />
        </div>
      )}

      {showNav && (
        <nav className="tabs">
          <button className={'t' + (screen === 'home' ? ' on' : '')} onClick={() => go('home')}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v9H4z" /></svg>Home</button>
          <button className="plus" aria-label="Create" onClick={startOver}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
          <button className={'t' + (screen === 'vault' ? ' on' : '')} onClick={() => go('vault')}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="12" cy="12" r="3.5" /></svg>Vault</button>
        </nav>
      )}

      {lb !== null && cur && <Lightbox k={cur} index={lb} onClose={() => setLb(null)} />}

      {sheet && (
        <div className="sheetbg"><div className="sheet">
          <div className="serif" style={{ fontSize: 23, textAlign: 'center' }}>{sheet === 'share' ? 'Share with family' : sheet === 'rename' ? 'Rename' : sheet === 'account' ? 'Delete your account?' : sheet === 'delete' ? `Delete "${(target ?? cur)?.title}"?` : target?.title}</div>
          {sheet === 'menu' && target && <>
            <button className="btn2" style={{ minHeight: 50 }} onClick={() => { setCur(target); setSaved(true); go('result') }}>Open</button>
            <button className="btn2" style={{ minHeight: 50 }} onClick={() => { setDraft(target.title); setSheet('rename') }}>Rename</button>
            <button className="btn2" style={{ minHeight: 50 }} onClick={() => { setCur(target); setSaved(true); setSheet('share') }}>Share</button>
            <button className="btn2" style={{ minHeight: 50, color: 'var(--accent2)' }} onClick={() => setSheet('delete')}>Delete</button></>}
          {sheet === 'rename' && target && <>
            <label className="field">New name<input value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
            <button className="btn" onClick={async () => { const t = draft.trim() || target.title; await backend.rename(target.id, t); setSheet(null); refresh() }}>Save name</button></>}
          {sheet === 'delete' && target && <button className="btn" style={{ background: 'var(--accent2)' }} onClick={async () => { await backend.remove(target.id); setSheet(null); say('Deleted'); refresh() }}>Yes, delete it</button>}
          {sheet === 'account' && <>
            <div style={{ fontSize: 14, color: 'var(--mute)', textAlign: 'center', lineHeight: 1.5 }}>This removes your login, all your keepsakes and all your photos. It cannot be undone.</div>
            <button className="btn" style={{ background: 'var(--accent2)' }} onClick={async () => { try { await backend.deleteAccount(); setUser(null); setVault([]); setProfile({ plan: 'free', filmsLeft: 1 }); setSheet(null); go('home'); say('Your account was deleted') } catch { setSheet(null); say('Could not delete it. Please try again.') } }}>Yes, delete everything</button></>}
          {sheet === 'share' && cur && <>
            <button className="btn2" style={{ minHeight: 50 }} onClick={async () => { const link = `${location.origin}/s/${cur.shareId ?? cur.id}`; try { await navigator.clipboard.writeText(link); say('Link copied') } catch { say(link) } setSheet(null) }}>Copy link</button>
            <button className="btn" onClick={() => { setSheet(null); go('shared') }}>See what family sees</button></>}
          <button className="link" onClick={() => setSheet(null)}>Cancel</button>
        </div></div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      {sparkle && <svg className="spark" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 0Q13.5 10.5 24 12Q13.5 13.5 12 24Q10.5 13.5 0 12Q10.5 10.5 12 0" fill="#C9A45C" /></svg>}
    </div>
  )
}
