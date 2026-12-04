import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { detectPlatform, installStep, isWalkthroughDone, markWalkthroughDone, placeTooltip, resetWalkthrough, shouldAutoStartTour, stepsFor } from './walkthrough'

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx$/.test(p) ? [p] : [] })
const anchors = new Set<string>()
for (const f of walk(join(__dirname, '..'))) for (const m of readFileSync(f, 'utf8').matchAll(/data-tour="([\w-]+)"/g)) anchors.add(m[1])

describe('passi del tour', () => {
  for (const role of ['coach', 'athlete'] as const) {
    const steps = stepsFor(role)
    it(`${role}: id univoci e testi presenti`, () => {
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length)
      for (const s of steps) { expect(s.title.length).toBeGreaterThan(2); expect(s.body.length).toBeGreaterThan(10) }
      expect(steps.length).toBeGreaterThanOrEqual(8)
    })
    it(`${role}: ogni elemento evidenziato esiste nel codice (data-tour)`, () => {
      for (const s of steps) if (s.target) expect(anchors.has(s.target), `${s.id} → data-tour="${s.target}"`).toBe(true)
    })
  }
  it('il tour copre le sezioni principali e termina con le impostazioni', () => {
    expect(stepsFor('coach').map((s) => s.target)).toEqual(expect.arrayContaining(['nav', 'team-add', 'plan-add', 'sync', 'notifications']))
    expect(stepsFor('athlete').map((s) => s.target)).toEqual(expect.arrayContaining(['today-feedback', 'progress-stats']))
    for (const r of ['coach', 'athlete'] as const) expect(stepsFor(r).at(-1)?.target).toBe('settings')
  })
})

describe('placeTooltip', () => {
  const vp = { w: 390, h: 844 }, card = { w: 340, h: 200 }
  it('senza elemento: al centro', () => {
    const p = placeTooltip(null, card, vp)
    expect(p.where).toBe('center'); expect(p.left).toBe(25); expect(p.top).toBe(322)
  })
  it('sotto l’elemento se c’è spazio', () => {
    const p = placeTooltip({ top: 100, left: 20, width: 100, height: 40 }, card, vp)
    expect(p.where).toBe('below'); expect(p.top).toBe(154)
  })
  it('sopra se sotto non c’è spazio (elementi in basso, es. la barra)', () => {
    const p = placeTooltip({ top: 760, left: 16, width: 358, height: 60 }, card, vp)
    expect(p.where).toBe('above'); expect(p.top + card.h).toBeLessThan(760)
  })
  it('sempre dentro i margini orizzontali', () => {
    for (const left of [0, 20, 300, 380]) {
      const p = placeTooltip({ top: 100, left, width: 40, height: 40 }, card, vp)
      expect(p.left).toBeGreaterThanOrEqual(16); expect(p.left + card.w).toBeLessThanOrEqual(vp.w - 16)
    }
  })
  it('se non entra né sopra né sotto: al centro', () => {
    expect(placeTooltip({ top: 150, left: 20, width: 350, height: 540 }, card, vp).where).toBe('center')
  })
})

describe('stato del tour', () => {
  beforeEach(() => resetWalkthrough())
  it('si ricorda quando è stato completato', () => {
    expect(isWalkthroughDone()).toBe(false)
    markWalkthroughDone(); expect(isWalkthroughDone()).toBe(true)
    resetWalkthrough(); expect(isWalkthroughDone()).toBe(false)
  })
})

describe('installazione come app (PWA)', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
  const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'
  const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
  it('riconosce iPhone, iPad (anche in modalità desktop), Android e computer', () => {
    expect(detectPlatform(IPHONE, 5)).toBe('ios')
    expect(detectPlatform(IPAD, 5)).toBe('ios')
    expect(detectPlatform(IPAD, 0)).toBe('other') // un vero Mac non ha schermo touch
    expect(detectPlatform(ANDROID, 5)).toBe('android')
    expect(detectPlatform(WIN, 0)).toBe('other')
  })
  it('le istruzioni sono separate per iOS e Android e partono dal dispositivo in uso', () => {
    const s = installStep('android')
    expect(s.tabs?.map((x) => x.id)).toEqual(['ios', 'android'])
    for (const x of s.tabs ?? []) { expect(x.steps.length).toBeGreaterThanOrEqual(3); expect(new Set(x.steps).size).toBe(x.steps.length) }
    expect(s.defaultTab).toBe('android')
    expect(installStep('ios').defaultTab).toBe('ios')
    expect(installStep('other').defaultTab).toBe('ios')
    expect(s.tabs?.[0].steps.join(' ')).toMatch(/Safari/); expect(s.tabs?.[1].steps.join(' ')).toMatch(/Chrome/)
  })
  it('il passo c’è per coach e atleta, prima delle impostazioni, e sparisce se l’app è già installata', () => {
    for (const r of ['coach', 'athlete'] as const) {
      const ids = stepsFor(r, { standalone: false }).map((s) => s.id)
      expect(ids.at(-1)).toBe('settings'); expect(ids.at(-2)).toBe('install')
      expect(stepsFor(r, { standalone: true }).some((s) => s.id === 'install')).toBe(false)
    }
  })
})

describe('tour come guida iniziale', () => {
  beforeEach(() => resetWalkthrough())
  it('parte da solo alla prima apertura e non più dopo il completamento', () => {
    expect(shouldAutoStartTour({ legacyDone: false })).toBe(true)
    markWalkthroughDone()
    expect(shouldAutoStartTour({ legacyDone: false })).toBe(false)
  })
  it('chi aveva già completato il vecchio tutorial non rivede il tour da solo', () => {
    expect(shouldAutoStartTour({ legacyDone: true })).toBe(false)
  })
  it('inizia con un benvenuto con mascotte, senza elemento evidenziato, diverso per coach e atleta', () => {
    for (const r of ['coach', 'athlete'] as const) { const s = stepsFor(r)[0]; expect(s.id).toBe('welcome'); expect(s.mascot).toBe(true); expect(s.target).toBeUndefined() }
    expect(stepsFor('coach')[0].title).not.toBe(stepsFor('athlete')[0].title)
  })
})
