import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { t } from '../i18n'
import { addDays, addMonths, fmtDay, monthStart, weekStart } from '../lib/dates'

export type PlanView = 'week' | 'month' | 'year'

const lastOfMonth = (iso: string) => addDays(addMonths(monthStart(iso), 1), -1)
const weeksOfMonth = (iso: string): string[] => {
  const out: string[] = []
  const end = lastOfMonth(iso)
  for (let w = weekStart(monthStart(iso)); w <= end; w = addDays(w, 7)) out.push(w)
  return out
}

/**
 * Selettore del periodo (come in money-duo): toccando l'indicazione si sceglie se vedere una settimana, un mese o un anno
 * e quale. Settimana: elenco delle settimane del mese; Mese: griglia dei 12 mesi; Anno: griglia degli anni.
 */
export function PeriodPicker({ view, cursor, today, onPick, onClose }: { view: PlanView; cursor: string; today: string; onPick: (view: PlanView, cursor: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<PlanView>(view)
  const [nav, setNav] = useState(cursor) // mese/anno che si sta sfogliando nel selettore
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const away = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [onClose])

  const year = +nav.slice(0, 4)
  const curWeek = weekStart(cursor)
  const tabs: { id: PlanView; label: string }[] = [{ id: 'week', label: t('Settimana') }, { id: 'month', label: t('Mese') }, { id: 'year', label: t('Anno') }]
  return (
    <div ref={ref} role="group" aria-label={t('Scegli il periodo')} className="glass-strong absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-lg" data-testid="period-picker">
      <div className="flex items-center justify-between bg-brand/15 px-3 py-2 text-sm font-semibold">
        <span>{t('Periodo')}</span>
        <span className="flex items-center gap-1">
          <button type="button" className="rounded-md px-2 py-1 hover:bg-line/60" onClick={() => onPick(tab, today)}>{t('Oggi')}</button>
          <button type="button" className="rounded-md p-1 hover:bg-line/60" onClick={onClose} aria-label={t('Chiudi')}><X size={18} /></button>
        </span>
      </div>
      <div role="tablist" className="grid grid-cols-3 gap-1 p-2">
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={`rounded-md py-1.5 text-sm font-semibold ${tab === x.id ? 'bg-brand text-onbrand' : 'hover:bg-line/60'}`}>{x.label}</button>
        ))}
      </div>

      {tab === 'week' && (
        <div className="p-2 pt-0">
          <div className="flex items-center justify-between pb-1">
            <button type="button" className="rounded-md p-2 hover:bg-line/60" aria-label={t('Mese precedente')} onClick={() => setNav(addMonths(nav, -1))}><ChevronLeft size={18} /></button>
            <span className="text-sm font-bold capitalize">{fmtDay(nav, { month: 'long', year: 'numeric' })}</span>
            <button type="button" className="rounded-md p-2 hover:bg-line/60" aria-label={t('Mese successivo')} onClick={() => setNav(addMonths(nav, 1))}><ChevronRight size={18} /></button>
          </div>
          <ul className="space-y-1">
            {weeksOfMonth(nav).map((w) => (
              <li key={w}>
                <button type="button" aria-pressed={view === 'week' && w === curWeek} onClick={() => onPick('week', w)} className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm ${view === 'week' && w === curWeek ? 'bg-brand text-onbrand' : w === weekStart(today) ? 'text-brand hover:bg-line/60' : 'hover:bg-line/60'}`}>
                  <span className="font-semibold">{fmtDay(w, { day: 'numeric', month: 'short' })} – {fmtDay(addDays(w, 6), { day: 'numeric', month: 'short' })}</span>
                  {w === weekStart(today) && <span className="text-xs">{t('questa settimana')}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'month' && (
        <div className="p-2 pt-0">
          <div className="flex items-center justify-between pb-1">
            <button type="button" className="rounded-md p-2 hover:bg-line/60" aria-label={t('Anno precedente')} onClick={() => setNav(addMonths(nav, -12))}><ChevronLeft size={18} /></button>
            <button type="button" className="rounded-md px-3 py-1 text-base font-bold hover:bg-line/60" aria-label={`${t('Tutto il')} ${year}`} onClick={() => onPick('year', `${year}-01-01`)}>{year}</button>
            <button type="button" className="rounded-md p-2 hover:bg-line/60" aria-label={t('Anno successivo')} onClick={() => setNav(addMonths(nav, 12))}><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`).map((m) => {
              const on = view === 'month' && cursor.slice(0, 7) === m.slice(0, 7)
              return (
                <button key={m} type="button" aria-pressed={on} onClick={() => onPick('month', m)} className={`rounded-md py-3 text-sm font-medium capitalize ${on ? 'bg-brand text-onbrand' : m.slice(0, 7) === today.slice(0, 7) ? 'text-brand hover:bg-line/60' : 'hover:bg-line/60'}`}>
                  {fmtDay(m, { month: 'short' })}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'year' && (
        <div className="p-2 pt-0">
          <div className="grid grid-cols-3 gap-1">
            {Array.from({ length: 9 }, (_, i) => +today.slice(0, 4) - 4 + i).map((y) => {
              const on = view === 'year' && +cursor.slice(0, 4) === y
              return (
                <button key={y} type="button" aria-pressed={on} onClick={() => onPick('year', `${y}-01-01`)} className={`rounded-md py-3 text-base font-bold ${on ? 'bg-brand text-onbrand' : y === +today.slice(0, 4) ? 'text-brand hover:bg-line/60' : 'hover:bg-line/60'}`}>{y}</button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
