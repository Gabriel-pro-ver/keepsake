// ============================================================================
// KEEPSAKE — CINEMATIC FILM TIMELINE
// Photos + words in, a Shotstack Edit API timeline out.
// Pure TypeScript: no imports, network access, secrets, Node or Deno APIs.
// Public input/output types and buildTimeline's return shape are unchanged.
// ============================================================================

export type FilmItem = { url: string; isVideo: boolean; caption: string }
// firstBeatSec = when the first beat lands in the FILM. trimSec = skip this many seconds of the song's start
// (used to cut a long intro). volume is 0 to 1, default 0.8.
export type FilmMusic = { url: string; bpm: number; firstBeatSec?: number; trimSec?: number; volume?: number }
export type FilmInput = {
  title: string
  dateLabel: string
  fromName: string
  vibe: 'Cozy' | 'Party' | 'Nostalgic' | 'Trailer'
  items: FilmItem[]
  music?: FilmMusic // when present, every cut lands on a beat
  maxSeconds?: number // hard cap, default 60
  endText?: string // optional ending message on the closing card. Default: "Merry Christmas"
}
export type FilmOutput = { timeline: Record<string, unknown>; output: Record<string, unknown>; totalSeconds: number }

type Recipe = {
  seconds: number
  beatsPerPhoto: number
  filter?: string
  effects: string[]
  transitions: boolean
}

type Shot = { item: FilmItem; start: number; length: number; index: number }
type WrappedText = { text: string; longestLine: number }
type TextAnimation = { preset: string; duration: number; style?: string; direction?: string }
type TextOptions = {
  start: number
  length: number
  width: number
  height: number
  position: string
  offset?: { x?: number; y?: number }
  fontSize: number
  minFontSize: number
  weight: number
  color: string
  family?: string
  uppercase?: boolean
  letterSpacing?: number
  backgroundOpacity: number
  backgroundRadius: number
  padding: number
  animation?: TextAnimation
  strokeWidth?: number
}

const OUTRO_SECONDS = 4
const MAX_ITEMS = 40
const MIN_UNBEAT_SHOT_SECONDS = 0.6
const PORTRAIT_TEXT_WIDTH = 640

const RECIPES: Record<FilmInput['vibe'], Recipe> = {
  Cozy: {
    seconds: 4.2,
    beatsPerPhoto: 6,
    filter: 'boost',
    effects: ['zoomInSlow', 'slideRightSlow', 'zoomOutSlow', 'slideLeftSlow'],
    transitions: true,
  },
  Party: {
    seconds: 2.3,
    beatsPerPhoto: 4,
    filter: 'boost',
    effects: ['zoomInFast', 'slideUpFast', 'slideLeftFast', 'slideRightFast'],
    transitions: false,
  },
  Nostalgic: {
    seconds: 3.8,
    beatsPerPhoto: 5,
    filter: 'muted',
    effects: ['slideRightSlow', 'zoomOutSlow', 'slideLeftSlow', 'zoomInSlow'],
    transitions: true,
  },
  Trailer: {
    seconds: 2,
    beatsPerPhoto: 3,
    filter: 'contrast',
    effects: ['zoomInSlow', 'slideLeftFast', 'zoomInFast', 'slideRightFast', 'slideUpFast'],
    transitions: false,
  },
}

const FADE_TRANSITION = { in: 'fade', out: 'fade' }
const DARK_TEXT_PLATE = '#080A0F'
const WHITE = '#FFFFFF'

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

// Wrap at word boundaries, split unbroken strings safely, and cap the number
// of lines. The ellipsis is intentional: it is better to shorten copy than
// allow a customer's name or caption to leave the portrait-safe area.
function wrapText(value: string, charsPerLine: number, maxLines: number): WrappedText {
  const normalized = cleanText(value)
  if (!normalized) return { text: '', longestLine: 0 }

  const words = normalized.split(' ')
  const tokens: string[] = []
  for (const originalWord of words) {
    let word = originalWord
    while (Array.from(word).length > charsPerLine) {
      const chars = Array.from(word)
      tokens.push(chars.slice(0, charsPerLine).join(''))
      word = chars.slice(charsPerLine).join('')
    }
    if (word) tokens.push(word)
  }

  const lines: string[] = []
  let current = ''
  let tokenIndex = 0
  let truncated = false

  for (; tokenIndex < tokens.length; tokenIndex += 1) {
    const token = tokens[tokenIndex]
    const next = current ? current + ' ' + token : token
    if (Array.from(next).length <= charsPerLine) {
      current = next
      continue
    }

    if (current) lines.push(current)
    current = token
    if (lines.length >= maxLines) {
      truncated = true
      break
    }
  }

  if (!truncated && current) lines.push(current)
  if (lines.length > maxLines) {
    lines.length = maxLines
    truncated = true
  }
  if (tokenIndex < tokens.length - 1) truncated = true

  if (truncated && lines.length > 0) {
    const lastIndex = lines.length - 1
    const chars = Array.from(lines[lastIndex])
    if (chars.length >= charsPerLine) chars.length = charsPerLine - 1
    lines[lastIndex] = chars.join('') + '…'
  }

  const longestLine = lines.reduce((longest, line) => Math.max(longest, Array.from(line).length), 0)
  return { text: lines.join('\n'), longestLine }
}

function safeFontSize(baseSize: number, minSize: number, longestLine: number, width: number): number {
  if (longestLine <= 0) return baseSize
  // 0.88em is a conservative width estimate for wide uppercase glyphs.
  const widthLimited = Math.floor((width - 36) / (longestLine * 0.88))
  return Math.max(minSize, Math.min(baseSize, widthLimited))
}

function richTextClip(text: string, options: TextOptions): Record<string, unknown> {
  const longestLine = text.split('\n').reduce((longest, line) => Math.max(longest, Array.from(line).length), 0)
  const fontSize = safeFontSize(options.fontSize, options.minFontSize, longestLine, options.width)
  const asset: Record<string, unknown> = {
    type: 'rich-text',
    text,
    font: {
      family: options.family || 'Open Sans',
      size: fontSize,
      weight: options.weight,
      color: options.color,
    },
    style: {
      lineHeight: 1.08,
      ...(options.uppercase ? { textTransform: 'uppercase' } : {}),
      ...(typeof options.letterSpacing === 'number' ? { letterSpacing: options.letterSpacing } : {}),
    },
    shadow: { offsetX: 0, offsetY: 3, blur: 10, color: '#000000', opacity: 0.78 },
    background: {
      color: DARK_TEXT_PLATE,
      opacity: options.backgroundOpacity,
      borderRadius: options.backgroundRadius,
      wrap: true,
      padding: options.padding,
    },
    padding: options.padding,
    align: { horizontal: 'center', vertical: 'middle' },
  }

  if (options.strokeWidth && options.strokeWidth > 0) {
    asset.stroke = { width: options.strokeWidth, color: '#000000', opacity: 0.9 }
  }
  if (options.animation) asset.animation = options.animation

  return {
    asset,
    start: options.start,
    length: options.length,
    width: options.width,
    height: options.height,
    position: options.position,
    ...(options.offset ? { offset: options.offset } : {}),
  }
}

function trailerSecondsFor(index: number, count: number): number {
  if (count <= 1) return 4.1
  if (index === 0) return 3.4 // deliberate opening image
  if (index === count - 1) return 3.8 // final hero image gets the hold
  const rhythm = [2.0, 1.35, 1.15, 1.7, 1.25]
  return rhythm[(index - 1) % rhythm.length]
}

function desiredTrailerBeats(index: number, count: number): number {
  if (count <= 1) return 8
  if (index === 0) return 6
  if (index === count - 1) return 7
  // A deliberate trailer pattern: a longer opening, short middle beats,
  // then a stronger final hold. No fractional-beat durations are generated.
  const rhythm = [4, 3, 3, 4, 3]
  return rhythm[(index - 1) % rhythm.length]
}

function makeBeatAllocation(vibe: FilmInput['vibe'], count: number, beatBudget: number): number[] {
  if (count <= 0 || beatBudget <= 0) return []

  const visibleCount = Math.min(count, Math.floor(beatBudget))
  if (visibleCount <= 0) return []

  const targets = Array.from({ length: visibleCount }, (_, index) => {
    if (vibe === 'Trailer') return desiredTrailerBeats(index, visibleCount)
    return RECIPES[vibe].beatsPerPhoto
  })
  const allocation = Array(visibleCount).fill(1) as number[]
  let remaining = Math.max(0, Math.floor(beatBudget) - visibleCount)

  let order = Array.from({ length: visibleCount }, (_, index) => index)
  if (vibe === 'Trailer' && visibleCount > 1) {
    order = []
    let left = 0
    let right = visibleCount - 1
    while (left <= right) {
      order.push(left)
      if (right !== left) order.push(right)
      left += 1
      right -= 1
    }
  }

  // Allocate complete beats only. Trailer gives its opening and final hero
  // shots first claim on spare beats; other vibes share them evenly.
  while (remaining > 0) {
    let changed = false
    for (const index of order) {
      if (remaining <= 0) break
      if (allocation[index] < targets[index]) {
        allocation[index] += 1
        remaining -= 1
        changed = true
      }
    }
    if (!changed) break
  }

  return allocation
}

function makeShots(
  items: FilmItem[],
  vibe: FilmInput['vibe'],
  availableSeconds: number,
  musicBpm: number | undefined,
  offset: number,
): Shot[] {
  if (items.length === 0 || availableSeconds <= 0) return []

  const bpm = typeof musicBpm === 'number' && Number.isFinite(musicBpm) && musicBpm > 0
    ? musicBpm
    : undefined

  if (bpm) {
    const beatSeconds = 60 / bpm
    if (!Number.isFinite(beatSeconds) || beatSeconds <= 0) return []

    const beatBudget = Math.floor((availableSeconds / beatSeconds) + 1e-9)
    const allocation = makeBeatAllocation(vibe, items.length, beatBudget)
    const shots: Shot[] = []
    let cursor = offset

    allocation.forEach((beats, index) => {
      const length = beats * beatSeconds
      shots.push({ item: items[index], start: cursor, length, index })
      cursor += length
    })
    return shots
  }

  // Without a BPM, use the vibe's seconds-based edit recipe. If the requested
  // cap is tight, scale all shots uniformly while keeping cuts gap-free.
  let visibleCount = Math.min(
    items.length,
    Math.floor((availableSeconds + 1e-9) / MIN_UNBEAT_SHOT_SECONDS),
  )
  if (availableSeconds >= MIN_UNBEAT_SHOT_SECONDS && visibleCount === 0) visibleCount = 1
  if (visibleCount <= 0) return []

  const visibleItems = items.slice(0, visibleCount)
  const targets = visibleItems.map((_, index) =>
    vibe === 'Trailer' ? trailerSecondsFor(index, visibleCount) : RECIPES[vibe].seconds,
  )
  const targetTotal = targets.reduce((sum, value) => sum + value, 0)
  const scale = targetTotal > availableSeconds ? availableSeconds / targetTotal : 1

  const shots: Shot[] = []
  let cursor = offset
  visibleItems.forEach((item, index) => {
    const length = targets[index] * scale
    shots.push({ item, start: cursor, length, index })
    cursor += length
  })
  return shots
}

function makeMediaClip(shot: Shot, recipe: Recipe, vibe: FilmInput['vibe'], shotCount: number): Record<string, unknown> {
  const asset: Record<string, unknown> = shot.item.isVideo
    ? { type: 'video', src: shot.item.url, volume: 0 }
    : { type: 'image', src: shot.item.url }

  const clip: Record<string, unknown> = {
    asset,
    start: shot.start,
    length: shot.length,
    fit: 'crop',
  }

  if (recipe.filter) clip.filter = recipe.filter

  // Let the final Trailer photo breathe. A still, unanimated hero image is a
  // more deliberate ending than another automatic zoom.
  const isTrailerFinalShot = vibe === 'Trailer' && shot.index === shotCount - 1
  if (!shot.item.isVideo && !isTrailerFinalShot) {
    clip.effect = recipe.effects[shot.index % recipe.effects.length]
  }

  if (recipe.transitions) clip.transition = FADE_TRANSITION
  return clip
}

// Cinema bars. Verified on rendered frames: a shape clip ignores position 'top'/'bottom' (it lands in the
// middle), so the bar is centred and pushed to the edge with offset. A 30px bar on a 1280px-tall frame
// centred 0.4883 of the height from the middle sits exactly on the edge. Positive y moves up.
const BAR_PX = 30
const BAR_EDGE_OFFSET = 0.5 - BAR_PX / 2 / 1280

function makeLetterboxBar(edge: 'top' | 'bottom', start: number, totalSeconds: number): Record<string, unknown> {
  return {
    asset: {
      type: 'shape',
      shape: 'rectangle',
      rectangle: { width: 720, height: BAR_PX },
      fill: { color: '#050505', opacity: 1 },
    },
    start,
    length: Math.max(0, totalSeconds - start),
    position: 'center',
    offset: { y: edge === 'top' ? BAR_EDGE_OFFSET : -BAR_EDGE_OFFSET },
  }
}

export function buildTimeline(inp: FilmInput): FilmOutput {
  const vibe = RECIPES[inp.vibe] ? inp.vibe : 'Cozy'
  const recipe = RECIPES[vibe]
  const requestedMax = finiteNumber(inp.maxSeconds, 60)
  // A four-second end card is a product requirement. Four seconds is therefore
  // the smallest feasible output; all outputs are still capped at 60 seconds.
  const maxSeconds = Math.max(OUTRO_SECONDS, Math.min(60, requestedMax))

  const inputItems = Array.isArray(inp.items) ? inp.items : []
  const items = inputItems
    .filter((item) => item && typeof item.url === 'string' && item.url.trim().length > 0)
    .slice(0, MAX_ITEMS)

  const music = inp.music
  const firstBeat = finiteNumber(music?.firstBeatSec, 0)
  const offset = Math.min(Math.max(0, firstBeat), Math.max(0, maxSeconds - OUTRO_SECONDS))
  const availableForPhotos = Math.max(0, maxSeconds - offset - OUTRO_SECONDS)
  const shots = makeShots(items, vibe, availableForPhotos, music?.bpm, offset)
  const validBpm = typeof music?.bpm === 'number' && Number.isFinite(music.bpm) && music.bpm > 0
    ? music.bpm
    : undefined
  const beatSeconds = validBpm ? 60 / validBpm : undefined
  const mediaEnd = shots.length > 0
    ? shots[shots.length - 1].start + shots[shots.length - 1].length
    : offset
  const totalSeconds = Math.min(maxSeconds, mediaEnd + OUTRO_SECONDS)
  const actualEndCardStart = Math.max(0, totalSeconds - OUTRO_SECONDS)

  // The closing message is chosen by the customer. The fallback title and the opening tag follow its occasion.
  const endMessage = cleanText(inp.endText).slice(0, 40) || 'Merry Christmas'
  const endUpper = endMessage.toUpperCase()
  const occasion: 'christmas' | 'newyear' | 'custom' = /NEW YEAR/.test(endUpper)
    ? 'newyear'
    : /CHRISTMAS|XMAS/.test(endUpper) ? 'christmas' : 'custom'
  const wrappedEnd = wrapText(endMessage, 16, 2)
  const titleText = cleanText(inp.title)
    || (occasion === 'christmas' ? 'A Christmas to Remember' : occasion === 'newyear' ? 'A Year to Remember' : 'A Moment to Remember')
  const wrappedTitle = wrapText(titleText, 17, 3)
  const wrappedDate = wrapText(cleanText(inp.dateLabel), 25, 2)
  const wrappedFrom = wrapText(cleanText(inp.fromName), 26, 3)

  const titleTrack: Record<string, unknown>[] = []
  const dateTrack: Record<string, unknown>[] = []
  const captionTrack: Record<string, unknown>[] = []
  const outroHeadingTrack: Record<string, unknown>[] = []
  const outroFromTrack: Record<string, unknown>[] = []
  const kickerTrack: Record<string, unknown>[] = []

  if (shots.length > 0) {
    const firstShot = shots[0]
    const titleLength = beatSeconds
      ? Math.min(firstShot.length, beatSeconds * 4)
      : Math.min(firstShot.length, vibe === 'Trailer' ? 3.1 : 2.8)
    const titleAnimationDuration = Math.min(
      vibe === 'Party' ? 0.55 : vibe === 'Trailer' ? 0.7 : vibe === 'Nostalgic' ? 1.15 : 0.85,
      titleLength,
    )
    const titleAnimation: TextAnimation | undefined = titleAnimationDuration >= 0.1
      ? vibe === 'Party'
        ? { preset: 'slideIn', duration: titleAnimationDuration, style: 'word', direction: 'up' }
        : vibe === 'Trailer'
          ? { preset: 'shift', duration: titleAnimationDuration, style: 'word', direction: 'up' }
          : { preset: 'fadeIn', duration: titleAnimationDuration }
      : undefined

    titleTrack.push(richTextClip(wrappedTitle.text, {
      start: firstShot.start,
      length: titleLength,
      width: PORTRAIT_TEXT_WIDTH,
      height: 300,
      position: 'center',
      fontSize: vibe === 'Trailer' ? 60 : vibe === 'Party' ? 54 : 52,
      minFontSize: 30,
      weight: vibe === 'Nostalgic' ? 500 : 800,
      color: vibe === 'Nostalgic' ? '#FFF0D8' : WHITE,
      family: vibe === 'Nostalgic' ? 'Arapey' : vibe === 'Trailer' || vibe === 'Party' ? 'Montserrat' : 'Open Sans',
      uppercase: vibe === 'Trailer',
      letterSpacing: vibe === 'Trailer' ? 2 : vibe === 'Party' ? 0.5 : undefined,
      backgroundOpacity: vibe === 'Trailer' ? 0.72 : 0.66,
      backgroundRadius: vibe === 'Trailer' ? 8 : 18,
      padding: 20,
      animation: titleAnimation,
      strokeWidth: vibe === 'Trailer' ? 2 : 1,
    }))

    if (wrappedDate.text && firstShot.length >= 1.2) {
      const dateStart = firstShot.start
      const dateLength = beatSeconds
        ? Math.min(firstShot.length, beatSeconds * 4)
        : Math.min(firstShot.length, 2.2)
      dateTrack.push(richTextClip(wrappedDate.text, {
        start: dateStart,
        length: dateLength,
        width: PORTRAIT_TEXT_WIDTH,
        height: 110,
        position: 'top',
        offset: { y: -0.07 },
        fontSize: 29,
        minFontSize: 21,
        family: vibe === 'Nostalgic' ? 'Arapey' : 'Open Sans',
        weight: 600,
        color: '#FFF9EF',
        backgroundOpacity: 0.68,
        backgroundRadius: 12,
        padding: 12,
        animation: dateLength >= 0.1
          ? { preset: 'fadeIn', duration: Math.min(0.6, dateLength) }
          : undefined,
      }))
    }

    if (vibe === 'Trailer' && !wrappedDate.text) {
      kickerTrack.push(richTextClip(occasion === 'christmas' ? 'A CHRISTMAS FILM' : occasion === 'newyear' ? 'A NEW YEAR FILM' : 'A KEEPSAKE FILM', {
        start: firstShot.start,
        length: Math.min(firstShot.length, beatSeconds ? beatSeconds * 4 : 2.2),
        width: PORTRAIT_TEXT_WIDTH,
        height: 90,
        position: 'top',
        offset: { y: -0.17 },
        fontSize: 26,
        minFontSize: 22,
        weight: 800,
        color: '#F4D7A1',
        uppercase: true,
        letterSpacing: 3,
        backgroundOpacity: 0.52,
        backgroundRadius: 6,
        padding: 9,
        animation: firstShot.length >= 0.1
          ? { preset: 'fadeIn', duration: Math.min(0.65, firstShot.length) }
          : undefined,
      }))
    }
  }

  shots.forEach((shot) => {
    const caption = cleanText(shot.item.caption)
    if (!caption || shot.length < 0.48) return

    const wrappedCaption = wrapText(caption, 30, 4)
    const captionStart = shot.start
    const captionLength = shot.length
    const animation: TextAnimation | undefined = captionLength >= 0.75
      ? { preset: 'fadeIn', duration: Math.min(vibe === 'Trailer' ? 0.25 : 0.4, captionLength) }
      : undefined

    captionTrack.push(richTextClip(wrappedCaption.text, {
      start: captionStart,
      length: captionLength,
      width: PORTRAIT_TEXT_WIDTH,
      height: 220,
      position: 'bottom',
      offset: { y: vibe === 'Trailer' ? 0.105 : 0.075 },
      fontSize: vibe === 'Trailer' ? 32 : 34,
      minFontSize: 21,
      family: vibe === 'Nostalgic' ? 'Arapey' : vibe === 'Party' ? 'Montserrat' : 'Open Sans',
      weight: 600,
      color: WHITE,
      backgroundOpacity: vibe === 'Nostalgic' ? 0.76 : 0.8,
      backgroundRadius: vibe === 'Trailer' ? 5 : 12,
      padding: 14,
      animation,
      strokeWidth: 1,
    }))
  })

  // The final four seconds are a clean, dark end card. No photo is allowed to
  // bleed into this reserved ending.
  const outroHeading = richTextClip(wrappedEnd.text, {
    start: actualEndCardStart,
    length: OUTRO_SECONDS,
    width: PORTRAIT_TEXT_WIDTH,
    height: 170,
    position: 'center',
    offset: { y: 0.18 },
    fontSize: 58,
    minFontSize: 36,
    weight: 800,
    color: WHITE,
    uppercase: true,
    letterSpacing: 1.5,
    backgroundOpacity: 0,
    backgroundRadius: 0,
    padding: 8,
    animation: { preset: 'fadeIn', duration: 0.85 },
    strokeWidth: 1,
  })
  outroHeadingTrack.push(outroHeading)

  if (wrappedFrom.text) {
    const senderDelay = beatSeconds
      ? Math.min(2, Math.floor((OUTRO_SECONDS - 0.5) / beatSeconds)) * beatSeconds
      : 1.35
    const senderStart = actualEndCardStart + senderDelay
    const senderLength = Math.max(0.1, totalSeconds - senderStart)
    outroFromTrack.push(richTextClip('WITH LOVE, FROM\n' + wrappedFrom.text, {
      start: senderStart,
      length: senderLength,
      width: PORTRAIT_TEXT_WIDTH,
      height: 230,
      position: 'center',
      offset: { y: -0.18 },
      fontSize: 34,
      minFontSize: 23,
      weight: 600,
      color: '#F5DDB8',
      backgroundOpacity: 0.62,
      backgroundRadius: 14,
      padding: 16,
      animation: { preset: 'fadeIn', duration: 0.65 },
      strokeWidth: 1,
    }))
  }

  const mediaClips = shots.map((shot) => makeMediaClip(shot, recipe, vibe, shots.length))
  const tracks: Record<string, unknown>[] = []

  // Shotstack offsets: positive y moves a clip UP, negative moves it DOWN (verified on rendered frames).
  // Shotstack layers tracks in array order: first track is topmost.
  if (titleTrack.length) tracks.push({ clips: titleTrack })
  if (kickerTrack.length) tracks.push({ clips: kickerTrack })
  if (dateTrack.length) tracks.push({ clips: dateTrack })
  if (captionTrack.length) tracks.push({ clips: captionTrack })
  if (outroFromTrack.length) tracks.push({ clips: outroFromTrack })
  if (outroHeadingTrack.length) tracks.push({ clips: outroHeadingTrack })

  if (vibe === 'Trailer') {
    tracks.push({ clips: [makeLetterboxBar('top', offset, totalSeconds)] })
    tracks.push({ clips: [makeLetterboxBar('bottom', offset, totalSeconds)] })
  }

  if (mediaClips.length) tracks.push({ clips: mediaClips })

  if (music && typeof music.url === 'string' && music.url.trim()) {
    tracks.push({
      clips: [{
        asset: {
          type: 'audio',
          src: music.url,
          volume: Math.min(1, Math.max(0, finiteNumber(music.volume, 0.8))),
          effect: 'fadeOut',
          ...(finiteNumber(music.trimSec, 0) > 0 ? { trim: finiteNumber(music.trimSec, 0) } : {}),
        },
        start: 0,
        length: totalSeconds,
      }],
    })
  }

  const timeline: Record<string, unknown> = {
    background: '#08090D',
    tracks,
  }

  return {
    timeline,
    output: {
      format: 'mp4',
      resolution: 'hd',
      aspectRatio: '9:16',
      fps: 24,
      quality: 'high',
    },
    totalSeconds,
  }
}
