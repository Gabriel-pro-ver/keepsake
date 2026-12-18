import { useEffect, useRef, useState } from 'react'
import type { Keepsake } from '../types'
import { VIBE_FILTER } from '../theme'

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Stage({ k }: { k: Keepsake }) {
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(!reduce())
  const sx = useRef<number | null>(null)
  const n = k.items.length || 1
  const film = k.kind === 'Film'
  const step = (d: number) => setIdx((i) => (i + d + n) % n)
  useEffect(() => {
    if (!playing || k.videoUrl) return
    const t = setInterval(() => setIdx((i) => (i + 1) % n), film ? 2400 : 3500)
    return () => clearInterval(t)
  }, [playing, n, film, k.videoUrl])
  return (
    <>
      <div className="stage" onPointerDown={(e) => (sx.current = e.clientX)}
        onPointerUp={(e) => { const d = e.clientX - (sx.current ?? e.clientX); if (!k.videoUrl && Math.abs(d) > 40) step(d < 0 ? 1 : -1) }}>
        {k.videoUrl ? (
          <video src={k.videoUrl} controls playsInline style={{ pointerEvents: 'auto' }} />
        ) : k.items.map((it, i) => {
          const style = { filter: VIBE_FILTER[k.vibe], opacity: i === idx ? 1 : 0,
            transform: film ? (i === idx ? 'scale(1.1)' : 'scale(1)') : `translateX(${(i - idx) * 100}%)`,
            transition: film ? 'opacity 1s ease, transform 3.5s ease' : 'transform .5s ease' }
          return it.isVideo ? <video key={it.id} src={it.src} muted autoPlay loop playsInline style={style} /> : <img key={it.id} src={it.src} alt="" draggable={false} style={style} />
        })}
        {!k.videoUrl && k.items[idx]?.caption && <div style={{ position: 'absolute', left: 16, right: 16, bottom: 20, textAlign: 'center', color: '#fff', fontSize: 15, fontWeight: 500, textShadow: '0 2px 10px rgba(0,0,0,.7)', pointerEvents: 'none' }}>{k.items[idx].caption}</div>}
      </div>
      {!k.videoUrl && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
          <button className="round" style={{ width: 48, height: 48 }} aria-label="Previous" onClick={() => step(-1)}>←</button>
          <button className="btn2" style={{ width: 110 }} onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
          <button className="round" style={{ width: 48, height: 48 }} aria-label="Next" onClick={() => step(1)}>→</button>
        </div>
      )}
    </>
  )
}

export function Grid({ k, onOpen }: { k: Keepsake; onOpen: (i: number) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10 }}>
      {k.items.map((it, i) => (
        <button key={it.id} aria-label="Open photo" onClick={() => onOpen(i)}
          style={{ padding: 0, border: 0, borderRadius: 16, overflow: 'hidden', background: '#E7E0D3', height: i % 3 === 0 ? 250 : 170, gridColumn: i % 3 === 0 ? 'span 2' : 'span 1' }}>
          {it.isVideo ? <video src={it.src} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={it.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </button>
      ))}
    </div>
  )
}

export function Lightbox({ k, index, onClose }: { k: Keepsake; index: number; onClose: () => void }) {
  const it = k.items[index]
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20, background: '#100F0D', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20, padding: 16 }}>
      {it.isVideo ? <video src={it.src} controls playsInline style={{ width: '100%', maxHeight: 680 }} /> : <img src={it.src} alt="" style={{ width: '100%', maxHeight: 680, objectFit: 'contain', borderRadius: 16 }} />}
      <button className="btn2" style={{ alignSelf: 'center', width: 'auto', padding: '0 30px', background: 'transparent', color: '#FAF7F2', borderColor: '#555' }} onClick={onClose}>Close</button>
    </div>
  )
}
