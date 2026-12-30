import { useState } from 'react'
import { ChevronDown, Dumbbell } from 'lucide-react'
import { t } from '../i18n'
import { BlockList } from '../components/Workout'
import { Mascot } from '../components/Mascot'
import { EmptyState, PageHeader } from '../components/ui'
import { useEngine } from '../state/store'
import type { WorkoutBlock } from '../types'

/** Scheda comprimibile: il titolo con il numero di esercizi apre e chiude il contenuto. */
function SheetCard({ sheet, actions, defaultOpen = false }: { sheet: { name: string; notes: string; blocks: WorkoutBlock[] }; actions?: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const n = sheet.blocks.length
  return (
    <article className="card space-y-2 p-4" data-testid="strength-sheet">
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="flex min-w-0 flex-1 items-start gap-2 text-left" aria-expanded={open} aria-label={`${sheet.name}: ${open ? t('Comprimi') : t('Espandi')}`} onClick={() => setOpen(!open)}>
          <ChevronDown size={20} className={`mt-0.5 shrink-0 text-on-surface-variant transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />
          <span className="min-w-0">
            <span className="block text-title-medium font-semibold text-on-surface">{sheet.name}</span>
            {!open && <span className="block text-body-small text-on-surface-variant">{t('{n} esercizi', { n })}</span>}
          </span>
        </button>
        {actions}
      </div>
      {open && (
        <>
          {sheet.notes && <p className="rounded-md bg-secondary-container px-3 py-2 text-body-medium text-on-secondary-container"><span className="font-semibold">{t('Note del coach')}: </span>{sheet.notes}</p>}
          {n ? <BlockList blocks={sheet.blocks} /> : <p className="text-body-medium text-on-surface-variant">{t('Nessun esercizio nella scheda.')}</p>}
        </>
      )}
    </article>
  )
}

export default function Strength() {
  const e = useEngine()
  const groups = e.sources()
    .map((s) => ({ s, sheets: e.dbOf(s.id)?.strengthSheets ?? [] }))
    .filter((g) => g.sheets.length > 0)
  const multi = groups.length > 1
  return (
    <>
      <PageHeader title={t('Potenziamento')} sub={t('Schede di palestra dal tuo programma')} action={<Mascot who="coach" kind="bust" className="h-11 w-11 shrink-0" />} />
      {groups.length === 0 ? (
        <div className="flex flex-col items-center">
          <Mascot who="coach-run" kind="bust" className="h-20 w-20 -mb-2" />
          <EmptyState title={t('Nessuna scheda per ora')} text={t('Collega il tuo Google Sheet nelle Impostazioni per vedere le schede di potenziamento.')} />
        </div>
      ) : groups.map(({ s, sheets }) => (
        <section key={s.id} className="mb-4 space-y-2.5">
          {multi && <h2 className="section-label">{e.dbOf(s.id)?.athlete.coachName?.trim() || s.name}</h2>}
          {sheets.map((sh) => (
            <SheetCard key={sh.id} defaultOpen sheet={{ ...sh, name: `${t('Scheda {n}', { n: sh.slot })} · ${sh.name}` }} actions={<Dumbbell size={20} className="mt-1 shrink-0 text-warning" aria-hidden />} />
          ))}
        </section>
      ))}
    </>
  )
}
