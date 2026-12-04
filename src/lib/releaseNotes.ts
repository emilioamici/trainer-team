import { CHANGELOG, type ChangelogEntry } from './changelog'

/** Testo (Markdown) delle note di una versione, preso dal changelog dell'app: italiano e inglese. null se la voce non esiste. */
export const releaseNotes = (version: string, log: ChangelogEntry[] = CHANGELOG): string | null => {
  const e = log.find((x) => x.version === version)
  if (!e) return null
  return [
    `## ${e.title.it} · ${e.title.en}`,
    '',
    `_${e.date}_`,
    '',
    '### Italiano',
    ...e.items.map((i) => `- ${i.it}`),
    '',
    '### English',
    ...e.items.map((i) => `- ${i.en}`),
    '',
    '---',
    'App: https://fm-coach.it · Le novità si vedono anche nell’app: Impostazioni → Info sull’app → Novità.',
  ].join('\n')
}
