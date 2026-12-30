import { Check, Megaphone } from 'lucide-react'
import { lang, locale, t } from '../i18n'
import type { ChangelogEntry } from '../lib/changelog'
import { Mascot } from './Mascot'
import { Sheet } from './ui'

const when = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })

/** «Novità»: mostrato una volta dopo ogni aggiornamento (e riapribile da Impostazioni). */
export function WhatsNew({ open, entries, onClose }: { open: boolean; entries: ChangelogEntry[]; onClose: () => void }) {
  const l = lang()
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Novità')}
      zIndex={60}
      footer={<button className="btn btn-filled w-full" onClick={onClose}>{t('Ho capito')}</button>}
    >
      <div className="space-y-5 px-5 pb-3">
        <div className="flex items-end justify-center">
          <Mascot who="atleta" kind="bust" fade className="h-24" />
          <Mascot who="coach" kind="bust" fade className="-ml-3 h-24" />
        </div>
        {entries.map((en) => (
          <section key={en.version} className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-2.5 py-1 text-xs font-bold text-primary">
                <Megaphone size={13} />{t('Versione {v}', { v: en.version })}
              </span>
              <span className="text-xs text-on-surface-variant">{when(en.date)}</span>
            </div>
            <h3 className="text-lg font-extrabold leading-tight">{en.title[l]}</h3>
            <ul className="space-y-2">
              {en.items.map((it) => (
                <li key={it.it} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary-container text-primary"><Check size={12} strokeWidth={3} /></span>
                  <span>{it[l]}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  )
}
