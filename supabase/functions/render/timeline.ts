// ============================================================================
// THE FILM LOOK. This is the only file that decides how a Keepsake film looks.
// It is a pure function: photos + words in, Shotstack timeline JSON out.
// No database, no network, no secrets. Safe to rewrite completely.
// Contract: see FILM_BRIEF.md in the repo root.
// ============================================================================

export type FilmItem = { url: string; isVideo: boolean; caption: string }
export type FilmMusic = { url: string; bpm: number; firstBeatSec?: number }
export type FilmInput = {
  title: string
  dateLabel: string
  fromName: string
  vibe: 'Cozy' | 'Party' | 'Nostalgic' | 'Trailer'
  items: FilmItem[]
  music?: FilmMusic // when present, every cut lands on a beat
  maxSeconds?: number // hard cap, default 60
}
export type FilmOutput = { timeline: Record<string, unknown>; output: Record<string, unknown>; totalSeconds: number }

type Recipe = {
  beatsPerPhoto: number // how many beats each photo stays (used when music has a BPM)
  seconds: number // seconds per photo when there is no music
  filter?: string; zoom: string
  intro: string; outro: string; titleSize: string; captionStyle: string
}
const RECIPES: Record<FilmInput['vibe'], Recipe> = {
  Cozy: { beatsPerPhoto: 4, seconds: 4, zoom: 'zoomInSlow', intro: 'vogue', outro: 'vogue', titleSize: 'large', captionStyle: 'subtitle' },
  Party: { beatsPerPhoto: 2, seconds: 2.5, filter: 'boost', zoom: 'zoomIn', intro: 'chunk', outro: 'chunk', titleSize: 'large', captionStyle: 'subtitle' },
  Nostalgic: { beatsPerPhoto: 4, seconds: 4.5, filter: 'muted', zoom: 'slideRightSlow', intro: 'sketchy', outro: 'sketchy', titleSize: 'large', captionStyle: 'subtitle' },
  Trailer: { beatsPerPhoto: 2, seconds: 2.2, filter: 'contrast', zoom: 'zoomIn', intro: 'blockbuster', outro: 'blockbuster', titleSize: 'x-large', captionStyle: 'subtitle' },
}
const OUTRO_SECONDS = 4
const FADE = { in: 'fade', out: 'fade' }

export function buildTimeline(inp: FilmInput): FilmOutput {
  const r = RECIPES[inp.vibe] ?? RECIPES.Cozy
  const max = inp.maxSeconds ?? 60
  const n = Math.max(inp.items.length, 1)

  // How long each photo stays. With music, snap to whole beats so cuts land on the rhythm.
  let per = r.seconds
  const bpm = inp.music?.bpm
  if (bpm && bpm > 0) per = r.beatsPerPhoto * (60 / bpm)
  per = Math.max(1.2, Math.min(per, (max - OUTRO_SECONDS) / n))
  const offset = inp.music?.firstBeatSec ?? 0 // first beat of the song; photos start on it

  const clips = inp.items.map((it, i) => ({
    asset: it.isVideo ? { type: 'video', src: it.url, volume: 0 } : { type: 'image', src: it.url },
    start: offset + i * per, length: per, fit: 'cover',
    ...(it.isVideo ? {} : { effect: r.zoom }),
    ...(r.filter ? { filter: r.filter } : {}),
    transition: FADE,
  }))
  const total = offset + inp.items.length * per

  const title = (text: string, start: number, length: number, style: string, size: string, position = 'center') =>
    ({ asset: { type: 'title', text, style, size }, start, length, position, transition: FADE })

  const intro = [
    title(inp.title, offset + 0.4, Math.min(3.2, total), r.intro, r.titleSize),
    ...(inp.dateLabel ? [title(inp.dateLabel, offset + 1.2, Math.min(2.4, total), 'subtitle', 'x-small', 'bottom')] : []),
  ]
  // A caption only shows on the photo it belongs to.
  const captions = inp.items.flatMap((it, i) => it.caption.trim()
    ? [title(it.caption.trim(), offset + i * per + 0.3, Math.max(per - 0.6, 0.8), r.captionStyle, 'small', 'bottom')] : [])
  const outro = [
    title('Merry Christmas', total + 0.3, OUTRO_SECONDS - 0.5, r.outro, r.titleSize),
    ...(inp.fromName ? [title('from ' + inp.fromName, total + 1.1, OUTRO_SECONDS - 1.3, 'subtitle', 'small', 'bottom')] : []),
  ]

  const timeline: Record<string, unknown> = {
    background: '#14110F',
    tracks: [{ clips: [...intro, ...captions, ...outro] }, { clips }],
  }
  if (inp.music) timeline.soundtrack = { src: inp.music.url, effect: 'fadeOut', volume: 0.8 }
  return { timeline, output: { format: 'mp4', resolution: 'hd', aspectRatio: '9:16' }, totalSeconds: total + OUTRO_SECONDS }
}
