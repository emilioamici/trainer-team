import { useEffect, useState } from 'react'
import { BookmarkPlus, Trash2 } from 'lucide-react'
import { t } from '../i18n'
import { DISCIPLINES } from '../lib/disciplines'
import type { WorkoutSession, WorkoutTemplate } from '../types'
import { Badge, Confirm, Sheet, TextField } from './ui'

/** «Salva come modello»: chiede il nome e lo salva nel registro del coach. */
export function TemplateNameSheet({ s, onSave, onClose }: { s: WorkoutSession | null; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  useEffect(() => { setName(s?.title ?? '') }, [s?.id])
  const valid = name.trim().length > 0
  return (
    <Sheet open={!!s} onClose={onClose} zIndex={60} title={t('Salva come modello')}
      footer={<button type="button" className="btn btn-filled w-full" disabled={!valid} onClick={() => { onSave(name.trim()); onClose() }}><BookmarkPlus size={18} />{t('Salva il modello')}</button>}>
      <div className="space-y-3 pb-3">
        <TextField
          label={t('Nome del modello')}
          value={name}
          maxLength={80}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && valid) { onSave(name.trim()); onClose() } }}
          helper={t('Il modello conserva disciplina, blocchi e note, senza data né feedback. Lo ritrovi in «Da modello» quando crei un nuovo allenamento, su tutti i tuoi dispositivi.')}
        />
      </div>
    </Sheet>
  )
}

/** «Da modello»: elenco dei modelli del coach; un tocco li applica, il cestino li elimina. */
export function TemplatePickerSheet({ open, templates, onPick, onDelete, onClose }: { open: boolean; templates: WorkoutTemplate[]; onPick: (tpl: WorkoutTemplate) => void; onDelete?: (id: string) => void; onClose: () => void }) {
  const [ask, setAsk] = useState<WorkoutTemplate | null>(null)
  const sorted = [...templates].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <Sheet open={open} onClose={onClose} zIndex={60} title={t('Da modello')}>
        <div className="space-y-2 px-5 pb-4">
          {sorted.length === 0 && <p className="text-sm text-on-surface-variant">{t('Nessun modello salvato: apri un allenamento e scegli «Salva come modello».')}</p>}
          <ul className="space-y-2">
            {sorted.map((tpl) => {
              const d = DISCIPLINES[tpl.discipline] ?? DISCIPLINES.potenziamento
              const Icon = d.icon
              return (
                <li key={tpl.id} className="flex items-center gap-2">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-outline-variant bg-surface p-3 text-left active:bg-surface-container-highest" onClick={() => { onPick(tpl); onClose() }}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{tpl.name}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge className={d.badge}><Icon size={12} />{t(d.label)}</Badge>
                        <span className="text-xs text-on-surface-variant">{tpl.blocks.length === 1 ? t('1 blocco') : t('{n} blocchi', { n: tpl.blocks.length })}</span>
                      </span>
                    </span>
                  </button>
                  {onDelete && <button type="button" className="icon-btn !text-error" aria-label={`${t('Elimina')}: ${tpl.name}`} onClick={() => setAsk(tpl)}><Trash2 size={16} /></button>}
                </li>
              )
            })}
          </ul>
        </div>
      </Sheet>
      <Confirm open={!!ask} title={t('Eliminare il modello?')} text={t('Sparirà dall’elenco su tutti i tuoi dispositivi. Gli allenamenti già creati non cambiano.')} confirmLabel={t('Elimina')} zIndex={70} onConfirm={() => { if (ask && onDelete) onDelete(ask.id) }} onClose={() => setAsk(null)} />
    </>
  )
}
