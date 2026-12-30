import { useState } from 'react'
import { ArrowDown, ArrowUp, ChartLine, Plus, Trash2 } from 'lucide-react'
import { t } from '../i18n'
import { fmtDay, todayISO } from '../lib/dates'
import { parseNum } from '../lib/files'
import { CUSTOM_METRIC, fmtNumber, fmtSigned, groupSeries, isIsoDate, METRICS, type Series } from '../lib/measurements'
import type { Measurement } from '../types'
import { MeasurementChart } from './MeasurementChart'
import { Confirm, SelectField, TextField } from './ui'

export interface MeasurementInput { date: string; metric: string; value: number; label?: string; unit?: string; note?: string }

/**
 * Test fisici e misurazioni di un atleta (salto, sprint, massimali, peso…): per ogni misura l'ultimo valore, la variazione, il record e il grafico.
 * Chi può modificare il piano (coach, piano personale) aggiunge ed elimina; l'atleta con il piano del coach li vede soltanto.
 */
export function MeasurementsPanel({ measurements, editable, onAdd, onRemove }: { measurements: Measurement[]; editable: boolean; onAdd?: (m: MeasurementInput) => void; onRemove?: (id: string) => void }) {
  const series = groupSeries(measurements)
  const [adding, setAdding] = useState(false)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [ask, setAsk] = useState<Measurement | null>(null)

  return (
    <div className="space-y-3">
      {series.length === 0 && !adding && (
        <p className="text-body-medium text-on-surface-variant">{editable ? t('Nessuna misurazione: aggiungi il primo test per vedere l’andamento nel tempo.') : t('Il coach non ha ancora registrato test o misurazioni.')}</p>
      )}
      {series.map((s) => <SeriesCard key={s.key} s={s} open={openKey === s.key} onToggle={() => setOpenKey(openKey === s.key ? null : s.key)} editable={editable} onAskRemove={setAsk} />)}
      {editable && onAdd && (adding
        ? <AddForm onCancel={() => setAdding(false)} onSave={(m) => { onAdd(m); setAdding(false) }} />
        : <button type="button" className="btn btn-tonal w-full" onClick={() => setAdding(true)}><Plus size={18} />{t('Nuova misurazione')}</button>)}
      <Confirm open={!!ask} title={t('Eliminare la misurazione?')} text={ask ? `${fmtDay(ask.date, { day: 'numeric', month: 'long', year: 'numeric' })} · ${fmtNumber(ask.value, 2)}` : undefined} confirmLabel={t('Elimina')} zIndex={70} onConfirm={() => { if (ask && onRemove) onRemove(ask.id) }} onClose={() => setAsk(null)} />
    </div>
  )
}

function SeriesCard({ s, open, onToggle, editable, onAskRemove }: { s: Series; open: boolean; onToggle: () => void; editable: boolean; onAskRemove: (m: Measurement) => void }) {
  const Arrow = s.delta !== null && s.delta < 0 ? ArrowDown : ArrowUp
  const tone = s.improved === null ? 'text-on-surface-variant' : s.improved ? 'text-success' : 'text-warning'
  return (
    <section className="card-outlined p-3.5" aria-label={s.label}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-title-small text-on-surface">{s.label}</p>
          <p className="text-body-small text-on-surface-variant">{t('Record')}: {fmtNumber(s.best.value, s.decimals)} {s.unit} · {fmtDay(s.best.date, { day: 'numeric', month: 'short' })}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-title-large font-semibold leading-none text-on-surface">{fmtNumber(s.latest.value, s.decimals)} <span className="text-label-small text-on-surface-variant">{s.unit}</span></p>
          {s.delta !== null && s.delta !== 0 && (
            <p className={`mt-1 flex items-center justify-end gap-0.5 text-label-small ${tone}`}><Arrow size={12} strokeWidth={3} />{fmtSigned(s.delta, s.decimals)} {s.unit}</p>
          )}
        </div>
      </div>
      <div className="mt-2"><MeasurementChart series={s} /></div>
      <button type="button" className="btn btn-text mt-1 w-full !h-8 !text-label-medium" aria-expanded={open} onClick={onToggle}>
        <ChartLine size={14} />{open ? t('Nascondi i valori') : t('Mostra i valori ({n})', { n: s.points.length })}
      </button>
      {open && (
        <ul className="mt-2 divide-y divide-outline-variant text-body-medium">
          {[...s.points].reverse().map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-1.5">
              <span className="w-20 shrink-0 text-body-small text-on-surface-variant">{fmtDay(m.date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
              <span className="font-medium text-on-surface">{fmtNumber(m.value, s.decimals)} {s.unit}</span>
              {m.note && <span className="min-w-0 flex-1 truncate text-body-small text-on-surface-variant">{m.note}</span>}
              {!m.note && <span className="flex-1" />}
              {editable && <button type="button" className="icon-btn !h-8 !w-8 !text-error" aria-label={`${t('Elimina')}: ${fmtDay(m.date, { day: 'numeric', month: 'short' })}`} onClick={() => onAskRemove(m)}><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function AddForm({ onSave, onCancel }: { onSave: (m: MeasurementInput) => void; onCancel: () => void }) {
  const [metric, setMetric] = useState(METRICS[0].id)
  const [label, setLabel] = useState('')
  const [unit, setUnit] = useState('')
  const [date, setDate] = useState(todayISO())
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const custom = metric === CUSTOM_METRIC
  const num = parseNum(value)
  const preset = METRICS.find((x) => x.id === metric)
  const valid = num !== undefined && isIsoDate(date) && (!custom || label.trim().length > 0)
  const submit = () => { if (valid && num !== undefined) onSave({ date, metric, value: num, ...(custom ? { label: label.trim(), unit: unit.trim() } : {}), note: note.trim() }) }
  return (
    <div className="space-y-3 rounded-md border border-primary bg-surface p-4">
      <SelectField label={t('Misura')} value={metric} onChange={(e) => setMetric(e.target.value)}>
        {METRICS.map((m) => <option key={m.id} value={m.id}>{t(m.label)}</option>)}
        <option value={CUSTOM_METRIC}>{t('Altra misura…')}</option>
      </SelectField>
      {custom && (
        <div className="grid grid-cols-[1fr_6.5rem] gap-2">
          <TextField label={t('Nome della misura')} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} />
          <TextField label={t('Unità')} value={unit} maxLength={12} placeholder="cm, kg…" onChange={(e) => setUnit(e.target.value)} />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <TextField label={`${t('Valore')}${preset ? ` (${preset.unit.startsWith('rip') ? t(preset.unit) : preset.unit})` : ''}`} inputMode="decimal" value={value} placeholder="0" onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit() }} />
        <TextField type="date" label={t('Data')} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </div>
      <TextField label={t('Nota (facoltativa)')} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      <div className="flex gap-2">
        <button type="button" className="btn btn-tonal flex-1" onClick={onCancel}>{t('Annulla')}</button>
        <button type="button" className="btn btn-filled flex-[2]" disabled={!valid} onClick={submit}>{t('Salva la misurazione')}</button>
      </div>
    </div>
  )
}
