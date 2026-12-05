import { beforeEach, describe, expect, it, vi } from 'vitest'

// token valido in sessionStorage (stub minimale: i test girano senza DOM)
const store = new Map<string, string>()
vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })

const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 })

describe('createFile', () => {
  beforeEach(() => { vi.resetModules(); store.set('trainer:token', JSON.stringify({ token: 't', exp: Date.now() + 3_600_000 })) })

  it('crea _duoDB e trainer-plans se mancano e mette il file lì dentro, non nella radice', async () => {
    const calls: { url: string; body?: string }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined })
      if (url.includes('/files?q=')) return json({ files: [] })                 // nessuna cartella esiste
      if (url.includes('/files?fields=id')) return json({ id: `folder${calls.length}` }) // creazione cartella
      return json({ id: 'f1', name: 'x.json', version: '1', modifiedTime: '2026-01-01T00:00:00Z', ownedByMe: true, capabilities: { canEdit: true } })
    }))
    const d = await import('./googleDriveService')
    await d.createFile('x.json', { a: 1 }, 'athlete')
    const folders = calls.filter((c) => c.url.includes('/files?fields=id')).map((c) => JSON.parse(c.body!))
    expect(folders.map((f) => f.name)).toEqual(['_duoDB', 'trainer-plans'])
    expect(folders[0].parents).toEqual(['root'])
    expect(folders[1].parents).toHaveLength(1)
    expect(folders[1].parents[0]).not.toBe('root')
    const up = calls.find((c) => c.url.includes('uploadType=multipart'))!
    expect(up.body).toContain(`"parents":["${folders[1].parents[0] === 'root' ? '' : 'folder'}`)
  })

  it('riusa le cartelle già esistenti', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url)
      if (url.includes('/files?q=')) return json({ files: [{ id: 'esistente' }] })
      return json({ id: 'f1', name: 'x.json', version: '1', modifiedTime: '2026-01-01T00:00:00Z', ownedByMe: true, capabilities: { canEdit: true } })
    }))
    const d = await import('./googleDriveService')
    await d.createFile('x.json', {}, 'registry')
    expect(calls.some((u) => u.includes('/files?fields=id'))).toBe(false)
  })
})
