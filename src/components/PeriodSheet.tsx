import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { t } from '../i18n'
import { addMonths, fmtDay, fmtMonth, fmtWeekRange, monthGrid, monthStart, weekDays, weekStart } from '../lib/dates'
import { Segmented, Sheet } from './ui'

export type PlanView = 'week' | 'month'

/**
 * «Scegli il periodo» del Piano: si sceglie se guardare una settimana o un mese e quale.
 * Settimana: calendario del mese a righe (un tocco su una riga = quella settimana). Mese: i 12 mesi dell'anno.
 * «Oggi» riporta al periodo corrente nella vista scelta.
 */
export function PeriodSheet({ open, view, cursor, today, onPick, onClose }: { open: boolean; view: PlanView; cursor: string; today: string; onPick: (view: PlanView, date: string) => void; onClose: () => void }) {
  const [mode, setMode] = useState<PlanView>(view)
  const [shown, setShown] = useState(monthStart(cursor)) // mese mostrato nel calendario delle settimane
  const [year, setYear] = useState(Number(cursor.slice(0, 4))) // anno mostrato nella griglia dei mesi
  useEffect(() => { if (open) { setMode(view); setShown(monthStart(cursor)); setYear(Number(cursor.slice(0, 4))) } }, [open, view, cursor])

  const pick = (v: PlanView, d: string) => { onPick(v, d); onClose() }
  const grid = monthGrid(shown)
  const rows = Array.from({ length: grid.length / 7 }, (_, i) => grid.slice(i * 7, i * 7 + 7))
  const curWeek = weekStart(cursor)
  const monthIso = (m: number) => `${year}-${String(m + 1).padStart(2, '0')}-01`

  return (
    <Sheet open={open} onClose={onClose} title={t('Scegli il periodo')}
      footer={<button type="button" className="btn btn-tonal w-full" onClick={() => pick(mode, today)}>{t('Oggi')}</button>}>
      <div className="space-y-4 px-5 pb-3">
        <Segmented id="period-mode" value={mode} onChange={setMode} options={[{ value: 'week', label: t('Settimana') }, { value: 'month', label: t('Mese') }]} />

        {mode === 'week' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <button type="button" className="icon-btn" onClick={() => setShown(addMonths(shown, -1))} aria-label={t('Precedente')}><ChevronLeft size={18} /></button>
              <p className="font-bold capitalize">{fmtMonth(shown)}</p>
              <button type="button" className="icon-btn" onClick={() => setShown(addMonths(shown, 1))} aria-label={t('Successiva')}><ChevronRight size={18} /></button>
            </div>
            <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-on-surface-variant">
              {weekDays(weekStart(today)).map((d) => <span key={d}>{fmtDay(d, { weekday: 'short' })}</span>)}
            </div>
            <div className="space-y-1">
              {rows.map((row) => {
                const selected = row[0] === curWeek && view === 'week'
                return (
                  <button key={row[0]} type="button" aria-label={`${t('Settimana')} ${fmtWeekRange(row[0])}`} aria-current={selected ? 'true' : undefined}
                    onClick={() => pick('week', row[0])}
                    className={`grid w-full grid-cols-7 rounded-2xl py-2 text-center text-sm font-semibold transition-transform active:scale-[0.98] ${selected ? 'bg-primary text-on-primary' : 'hover:bg-surface-container-highest'}`}>
                    {row.map((d) => (
                      <span key={d} className={`${d.slice(0, 7) !== shown.slice(0, 7) ? (selected ? 'opacity-60' : 'text-on-surface-variant') : ''} ${d === today && !selected ? 'text-primary underline decoration-2 underline-offset-4' : ''}`}>{Number(d.slice(8))}</span>
                    ))}
                  </button>
                )
              })}
            </div>
            <p className="text-center text-xs text-on-surface-variant">{t('Tocca una riga per vedere quella settimana')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <button type="button" className="icon-btn" onClick={() => setYear(year - 1)} aria-label={t('Anno precedente')}><ChevronLeft size={18} /></button>
              <p className="font-bold">{year}</p>
              <button type="button" className="icon-btn" onClick={() => setYear(year + 1)} aria-label={t('Anno successivo')}><ChevronRight size={18} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 12 }, (_, m) => {
                const iso = monthIso(m)
                const selected = view === 'month' && cursor.slice(0, 7) === iso.slice(0, 7)
                const isNow = today.slice(0, 7) === iso.slice(0, 7)
                return (
                  <button key={iso} type="button" aria-current={selected ? 'true' : undefined} onClick={() => pick('month', iso)}
                    className={`rounded-2xl border py-3 text-sm font-semibold capitalize transition-transform active:scale-95 ${selected ? 'border-primary bg-primary text-on-primary' : isNow ? 'border-primary text-primary' : 'border-outline-variant bg-surface'}`}>
                    {fmtDay(iso, { month: 'long' })}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
