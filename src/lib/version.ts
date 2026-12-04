import { CHANGELOG, type ChangelogEntry } from './changelog'

/** Versione dell'app, letta da package.json al momento della build (formato 1.0.<numero PR>). */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'undefined' ? '0.0.0' : __APP_VERSION__

const KEY = 'trainer:seenVersion'

/** Confronta due versioni «x.y.z»: negativo se a < b, 0 se uguali, positivo se a > b. */
export const compareVersions = (a: string, b: string): number => {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0)
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

/** Voci di changelog uscite dopo `seen` fino a `current` (la più nuova per prima). Prima apertura (seen assente): nessuna. */
export const entriesSince = (seen: string | null, current: string, log: ChangelogEntry[] = CHANGELOG): ChangelogEntry[] =>
  seen
    ? log.filter((e) => compareVersions(e.version, seen) > 0 && compareVersions(e.version, current) <= 0).sort((a, b) => compareVersions(b.version, a.version))
    : []

export const getSeenVersion = (): string | null => {
  try { return localStorage.getItem(KEY) } catch { return null }
}
export const markVersionSeen = (v: string = APP_VERSION) => {
  try { localStorage.setItem(KEY, v) } catch { /* storage non disponibile */ }
}

/** Novità da mostrare all'avvio. Alla primissima apertura non mostra nulla e ricorda la versione (c'è già il tutorial). */
export const pendingWhatsNew = (): ChangelogEntry[] => {
  const seen = getSeenVersion()
  if (!seen) { markVersionSeen(); return [] }
  return entriesSince(seen, APP_VERSION)
}
