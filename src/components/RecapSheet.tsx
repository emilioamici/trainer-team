import { useState } from 'react'
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { t } from '../i18n'
import { addMonths, fmtMonth, todayISO, monthStart } from '../lib/dates'
import { copyText } from '../lib/files'
import { fmtMoney, monthRecap, recapText } from '../lib/recap'
import { whatsappUrl } from '../lib/sessionText'
import { useEngine } from '../state/store'
import type { Source } from '../types'
import { Sheet } from './ui'

/** Coach: lezioni svolte per atleta nel mese, tariffa, totale e messaggio di riepilogo da mandare. */
export function RecapSheet({ open, sources, onClose }: { open: boolean; sources: Source[]; onClose: () => void }) {
  const e = useEngine()
  const [month, setMonth] = useState(() => monthStart(todayISO()))
  const rows = sources.flatMap((s) => {
    const db = e.dbOf(s.id)
    if (!db) return []
    return [{ s, db, r: monthRecap(db, month, e.rateOf(s.id)) }]
  })
  const total = rows.reduce((a, x) => a + (x.r.total ?? 0), 0)
  const lessons = rows.reduce((a, x) => a + x.r.lessons, 0)
  const coachName = e.coachLabel() ?? ''
  const WA = `${import.meta.env.BASE_URL}brand/whatsapp.webp`

  return (
    <Sheet open={open} onClose={onClose} title={t('Riepilogo mensile')}>
      <div className="space-y-3 pb-3" data-testid="recap">
        <div className="flex items-center justify-between">
          <button className="icon-btn" aria-label={t('Mese precedente')} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
          <p className="font-bold capitalize" data-testid="recap-month">{fmtMonth(month)}</p>
          <button className="icon-btn" aria-label={t('Mese successivo')} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
        </div>
        {rows.length === 0 && <p className="text-sm text-muted">{t('Nessun atleta.')}</p>}
        {rows.map(({ s, db, r }) => {
          const msg = recapText(db.athlete.name, r, coachName)
          return (
            <article key={s.id} className="card space-y-2 p-3" data-testid="recap-row">
              <div className="flex items-center justify-between gap-2">
                <h3 className="min-w-0 truncate font-bold">{db.athlete.name}</h3>
                <span className="shrink-0 text-sm font-semibold">{r.lessons === 1 ? t('1 lezione') : t('{n} lezioni', { n: r.lessons })}</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
                  <span className="shrink-0">{t('Tariffa a lezione (€)')}</span>
                  <input className="input !py-2 min-w-0 text-ink" inputMode="decimal" aria-label={`${t('Tariffa a lezione (€)')}: ${db.athlete.name}`} defaultValue={r.rate ?? ''} placeholder="30"
                    onBlur={(ev) => { const v = parseFloat(ev.target.value.replace(',', '.')); e.setRate(s.id, Number.isFinite(v) && v >= 0 ? v : undefined) }} />
                </label>
                <p className="shrink-0 text-lg font-extrabold" data-testid="recap-total">{r.total !== undefined ? fmtMoney(r.total) : '—'}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn btn-soft !py-2 !text-xs" onClick={() => window.open(whatsappUrl(msg), '_blank', 'noopener')}><img src={WA} alt="" draggable={false} className="h-4 w-4" />WhatsApp</button>
                <button className="btn btn-soft !py-2 !text-xs" onClick={async () => e.notify((await copyText(msg)) ? t('Testo copiato') : t('Copia non riuscita'))}><Copy size={14} />{t('Copia testo')}</button>
              </div>
            </article>
          )
        })}
        {rows.length > 0 && (
          <p className="flex items-center justify-between rounded-2xl bg-brand/10 px-3 py-2.5 font-bold" data-testid="recap-sum">
            <span>{t('Totale del mese')} · {lessons === 1 ? t('1 lezione') : t('{n} lezioni', { n: lessons })}</span>
            <span>{fmtMoney(total)}</span>
          </p>
        )}
        <p className="text-xs text-muted">{t('Contano le lezioni completate o parziali. Le tariffe restano solo nel tuo registro, l’atleta non le vede.')}</p>
      </div>
    </Sheet>
  )
}
