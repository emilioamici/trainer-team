import { useEffect, useState } from 'react'
import { t } from '../i18n'
import type { SheetInfo } from '../services/xlsx'
import { Sheet } from './ui'

export interface PendingXlsx { file: File; list: SheetInfo[] }

/** Excel con più fogli: si sceglie da quali importare (di solito uno è il programma, gli altri schede o appunti). */
export function ExcelSheetsPicker({ pending, onClose, onConfirm }: { pending: PendingXlsx | null; onClose: () => void; onConfirm: (names: string[]) => void }) {
  const [on, setOn] = useState<Set<string>>(new Set())
  useEffect(() => { setOn(new Set(pending?.list.map((s) => s.name) ?? [])) }, [pending])
  const toggle = (n: string) => setOn((cur) => { const x = new Set(cur); if (x.has(n)) x.delete(n); else x.add(n); return x })
  return (
    <Sheet open={!!pending} onClose={onClose} zIndex={80} title={t('Da quali fogli importare?')}>
      <div className="space-y-3 px-5 pb-4" data-testid="excel-sheets">
        <p className="text-sm text-on-surface-variant">{t('Il file ha più fogli: scegli quelli da leggere. Gli altri vengono ignorati.')}</p>
        <ul className="space-y-2">
          {pending?.list.map((s) => (
            <li key={s.name}>
              <label className="card flex cursor-pointer items-center gap-3 p-3">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--brand)]" checked={on.has(s.name)} onChange={() => toggle(s.name)} />
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.name}</span><span className="block text-xs text-on-surface-variant">{s.rows === 1 ? t('1 riga') : t('{n} righe', { n: s.rows })}</span></span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-filled w-full" disabled={on.size === 0} onClick={() => onConfirm(pending!.list.map((s) => s.name).filter((n) => on.has(n)))}>{t('Importa i fogli scelti')}</button>
      </div>
    </Sheet>
  )
}
