/** File lunghi (Excel/CSV): l'AI si ferma dopo poche righe, quindi si divide in blocchi e si chiama una volta per blocco. */
export const CHUNK_ROWS = 40

/** Divide un testo tabellare in blocchi di al massimo `max` righe di dati, ripetendo in ogni blocco il titolo del foglio e l'intestazione. */
export const splitRows = (text: string, max = CHUNK_ROWS): string[] => {
  const lines = text.split(/\r?\n/)
  const chunks: string[] = []
  let title = '', header: string | null = null, cur: string[] = [], rows = 0
  const flush = () => { if (cur.length) chunks.push([title, header, ...cur].filter((x): x is string => !!x).join('\n')); cur = [] }
  for (const line of lines) {
    if (line.startsWith('### ')) { flush(); title = line; header = null; continue }
    if (!line.trim()) continue
    if (header === null) { header = line; continue }
    cur.push(line); rows++
    if (cur.length >= max) flush()
  }
  flush()
  return rows <= max ? [text] : chunks
}

/** Una scheda spezzata su più blocchi torna una sola: stesso nome = esercizi in fila. */
const mergeByName = (list: unknown[]): unknown[] => {
  const byName = new Map<string, Record<string, unknown>>()
  const out: unknown[] = []
  for (const item of list) {
    const o = item as Record<string, unknown> | null
    const name = o && typeof o === 'object' && typeof o.name === 'string' ? o.name.trim().toLowerCase() : ''
    const prev = name ? byName.get(name) : undefined
    if (prev && Array.isArray(prev.blocks) && Array.isArray(o!.blocks)) { prev.blocks = [...prev.blocks, ...(o!.blocks as unknown[])]; continue }
    const copy = o && typeof o === 'object' ? { ...o } : o
    if (name) byName.set(name, copy as Record<string, unknown>)
    out.push(copy)
  }
  return out
}

/** Unisce le risposte dei blocchi: le liste (sessions, sheets, athletes) si concatenano, il resto è quello del primo blocco. */
export const mergeAiJson = (texts: string[]): string => {
  if (texts.length === 1) return texts[0]!
  const parsed = texts.map((t, i) => { try { return JSON.parse(t) as Record<string, unknown> } catch { throw new Error(`La parte ${i + 1} di ${texts.length} non è un JSON valido: riprova o importa un periodo più breve`) } })
  const out = { ...parsed[0]! } as Record<string, unknown>
  for (const key of ['sessions', 'sheets', 'athletes']) {
    const lists = parsed.map((p) => (Array.isArray(p[key]) ? (p[key] as unknown[]) : []))
    if (lists.some((l) => l.length)) out[key] = key === 'sheets' ? mergeByName(lists.flat()) : lists.flat()
  }
  return JSON.stringify(out, null, 2)
}
