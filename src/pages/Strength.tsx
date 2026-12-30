import { useState } from 'react'
import { ChevronDown, Dumbbell, FileUp, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { t } from '../i18n'
import { BlockList, BlocksEditor } from '../components/Workout'
import { SheetsImportSheet } from '../components/SheetsImport'
import { Mascot } from '../components/Mascot'
import { Badge, Confirm, EmptyState, PageHeader, SelectField, Sheet, TextArea, TextField } from '../components/ui'
import { dropSheet, putSheet, SHEET_SLOTS, sheetFromTemplate } from '../lib/db'
import { uid } from '../lib/ids'
import { useEngine } from '../state/store'
import type { SheetSlot, Source, StrengthSheet, WorkoutBlock, WorkoutTemplate } from '../types'

const SLOTS = SHEET_SLOTS
const cleanBlocks = (blocks: WorkoutBlock[]) => blocks.filter((b) => b.title.trim() || b.notes || b.duration || b.load || b.sets)

interface Draft { name: string; notes: string; blocks: WorkoutBlock[] }

/** Editor di una scheda: serve sia per i modelli del coach sia per la copia di un atleta («affinare»). */
function SheetEditor({ open, title, initial, onSave, onClose }: { open: boolean; title: string; initial: Draft | null; onSave: (d: Draft) => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} zIndex={60} title={title}>
      {open && initial && <SheetEditorForm key={initial.name + initial.blocks.length} initial={initial} onSave={onSave} onClose={onClose} />}
    </Sheet>
  )
}
function SheetEditorForm({ initial, onSave, onClose }: { initial: Draft; onSave: (d: Draft) => void; onClose: () => void }) {
  const [d, setD] = useState<Draft>(initial)
  const valid = d.name.trim().length > 0
  return (
    <div className="space-y-4 pb-2">
      <TextField label={t('Nome della scheda')} value={d.name} maxLength={80} placeholder={t('es. Scheda gambe & core')} onChange={(e) => setD({ ...d, name: e.target.value })} />
      <BlocksEditor blocks={d.blocks} onChange={(blocks) => setD({ ...d, blocks })} />
      <TextArea label={t('Note tecniche del coach')} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
      <div className="flex gap-2">
        <button type="button" className="btn btn-tonal flex-1" onClick={onClose}>{t('Annulla')}</button>
        <button type="button" className="btn btn-filled flex-1" disabled={!valid} onClick={() => { onSave({ ...d, name: d.name.trim(), blocks: cleanBlocks(d.blocks) }); onClose() }}>{t('Salva')}</button>
      </div>
    </div>
  )
}

/** Scheda comprimibile: il titolo con il numero di esercizi apre e chiude il contenuto, i tasti d'azione restano sempre visibili. */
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

export function CoachStrength() {
  const e = useEngine()
  const library = e.templates().filter((x) => x.discipline === 'potenziamento').sort((a, b) => a.name.localeCompare(b.name))
  const athletes: Source[] = e.sources().filter((s) => s.kind === 'coach-athlete' || s.kind === 'demo')
  const [editTpl, setEditTpl] = useState<{ id: string | null; draft: Draft } | null>(null)
  const [delTpl, setDelTpl] = useState<WorkoutTemplate | null>(null)
  const [shareTpl, setShareTpl] = useState<WorkoutTemplate | null>(null)
  const [shareTo, setShareTo] = useState('')
  const [shareSlot, setShareSlot] = useState<SheetSlot>(1)
  const [editCopy, setEditCopy] = useState<{ src: Source; sheet: StrengthSheet } | null>(null)
  const [delCopy, setDelCopy] = useState<{ src: Source; sheet: StrengthSheet } | null>(null)
  const [openAthlete, setOpenAthlete] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const target = athletes.find((a) => a.id === shareTo) ?? athletes[0]
  const targetDb = target ? e.dbOf(target.id) : null
  const occupied = targetDb?.strengthSheets?.find((x) => x.slot === shareSlot)

  return (
    <>
      <PageHeader title={t('Potenziamento')} sub={t('Schede di palestra da condividere con gli atleti')} />
      <div className="mb-4 grid grid-cols-[1fr_auto] gap-2">
        <button type="button" className="btn btn-filled btn-large" onClick={() => setEditTpl({ id: null, draft: { name: '', notes: '', blocks: [] } })}><Plus size={20} />{t('Nuova scheda')}</button>
        <button type="button" className="btn btn-tonal btn-large" onClick={() => setImportOpen(true)}><FileUp size={20} />{t('Importa')}</button>
      </div>
      <SheetsImportSheet open={importOpen} onClose={() => setImportOpen(false)} />

      <section className="space-y-2.5" aria-label={t('Modelli di scheda')}>
        <h2 className="section-label">{t('Le tue schede modello')}</h2>
        {library.length === 0 && <EmptyState title={t('Nessuna scheda modello')} text={t('Crea una scheda di potenziamento: poi la condividi come scheda da 1 a 5 con gli atleti.')} />}
        {library.map((tpl) => (
          <SheetCard key={tpl.id} sheet={{ name: tpl.name, notes: tpl.coachNotes, blocks: tpl.blocks }} actions={
            <div className="flex shrink-0 gap-1">
              <button type="button" className="icon-btn" aria-label={`${t('Condividi con un atleta')}: ${tpl.name}`} onClick={() => { setShareTpl(tpl); setShareTo(athletes[0]?.id ?? ''); setShareSlot(1) }}><Send size={18} /></button>
              <button type="button" className="icon-btn" aria-label={`${t('Modifica')}: ${tpl.name}`} onClick={() => setEditTpl({ id: tpl.id, draft: { name: tpl.name, notes: tpl.coachNotes, blocks: tpl.blocks } })}><Pencil size={18} /></button>
              <button type="button" className="icon-btn !text-error" aria-label={`${t('Elimina')}: ${tpl.name}`} onClick={() => setDelTpl(tpl)}><Trash2 size={18} /></button>
            </div>
          } />
        ))}
      </section>

      {athletes.length > 0 && (
        <section className="mt-6 space-y-2.5" aria-label={t('Schede degli atleti')}>
          <h2 className="section-label">{t('Schede condivise con gli atleti')}</h2>
          {athletes.map((a) => {
            const db = e.dbOf(a.id)
            const sheets = db?.strengthSheets ?? []
            const open = openAthlete === a.id
            return (
              <div key={a.id} className="card p-4">
                <button type="button" className="flex w-full items-center justify-between gap-2 text-left" aria-expanded={open} onClick={() => setOpenAthlete(open ? null : a.id)}>
                  <span className="text-title-medium text-on-surface">{db?.athlete.name || a.name}</span>
                  <Badge className="bg-warning-container text-on-warning-container">{sheets.length === 1 ? t('1 scheda') : t('{n} schede', { n: sheets.length })}</Badge>
                </button>
                {open && (
                  <div className="mt-3 space-y-2">
                    {SLOTS.map((n) => {
                      const sh = sheets.find((x) => x.slot === n)
                      return sh ? (
                        <SheetCard key={n} sheet={{ ...sh, name: `${t('Scheda {n}', { n })} · ${sh.name}` }} actions={
                          <div className="flex shrink-0 gap-1">
                            <button type="button" className="icon-btn" aria-label={`${t('Affina')}: ${sh.name}`} onClick={() => setEditCopy({ src: a, sheet: sh })}><Pencil size={18} /></button>
                            <button type="button" className="icon-btn !text-error" aria-label={`${t('Rimuovi')}: ${sh.name}`} onClick={() => setDelCopy({ src: a, sheet: sh })}><Trash2 size={18} /></button>
                          </div>
                        } />
                      ) : <p key={n} className="rounded-md bg-surface-container-highest px-3 py-2 text-body-small text-on-surface-variant">{t('Scheda {n}', { n })}: {t('vuota')}</p>
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {/* nuovo / modifica modello */}
      <SheetEditor open={!!editTpl} title={editTpl?.id ? t('Modifica scheda') : t('Nuova scheda')} initial={editTpl?.draft ?? null} onClose={() => setEditTpl(null)}
        onSave={(d) => { if (editTpl) { e.saveTemplateRaw({ id: editTpl.id ?? uid('tpl-'), name: d.name, discipline: 'potenziamento', coachNotes: d.notes, blocks: d.blocks, updatedAt: '' }); e.notify(t('Scheda salvata')) } }} />
      <Confirm open={!!delTpl} title={t('Eliminare la scheda modello?')} text={t('Le schede già condivise con gli atleti restano com’erano.')} confirmLabel={t('Elimina')} onConfirm={() => { if (delTpl) e.removeTemplate(delTpl.id) }} onClose={() => setDelTpl(null)} />

      {/* condividi con un atleta */}
      <Sheet open={!!shareTpl} onClose={() => setShareTpl(null)} zIndex={60} title={t('Condividi con un atleta')}
        footer={<button type="button" className="btn btn-filled w-full" disabled={!target || !shareTpl} onClick={() => {
          if (!shareTpl || !target) return
          const sheet = sheetFromTemplate(shareTpl, shareSlot)
          e.mutate(target.id, (d) => putSheet(d, sheet, e.by()))
          e.announce(target.id, { type: 'plan', title: sheet.name })
          e.notify(t('Scheda condivisa'))
          setShareTpl(null)
        }}><Send size={18} />{t('Condividi')}</button>}>
        <div className="space-y-3 pb-3">
          {athletes.length === 0 ? <p className="text-body-medium text-on-surface-variant">{t('Aggiungi prima un atleta.')}</p> : (
            <>
              <SelectField label={t('Atleta')} value={target?.id ?? ''} onChange={(ev) => setShareTo(ev.target.value)}>
                {athletes.map((a) => <option key={a.id} value={a.id}>{e.dbOf(a.id)?.athlete.name || a.name}</option>)}
              </SelectField>
              <SelectField label={t('Come')} value={shareSlot} onChange={(ev) => setShareSlot(Number(ev.target.value) as SheetSlot)}>
                {SLOTS.map((n) => <option key={n} value={n}>{t('Scheda {n}', { n })}</option>)}
              </SelectField>
              {occupied && <p className="notice-warn">{t('Sostituisce la scheda {n} attuale: «{name}».', { n: shareSlot, name: occupied.name })}</p>}
              <p className="text-body-small text-on-surface-variant">{t('L’atleta riceve una copia: puoi affinarla per lui senza cambiare la scheda modello.')}</p>
            </>
          )}
        </div>
      </Sheet>

      {/* affina la copia dell'atleta */}
      <SheetEditor open={!!editCopy} title={t('Affina la scheda')} initial={editCopy ? { name: editCopy.sheet.name, notes: editCopy.sheet.notes, blocks: editCopy.sheet.blocks } : null} onClose={() => setEditCopy(null)}
        onSave={(d) => { if (editCopy) { const { src, sheet } = editCopy; e.mutate(src.id, (db) => putSheet(db, { ...sheet, name: d.name, notes: d.notes, blocks: d.blocks }, e.by())); e.announce(src.id, { type: 'plan', title: d.name }); e.notify(t('Scheda aggiornata')) } }} />
      <Confirm open={!!delCopy} title={t('Togliere la scheda all’atleta?')} text={t('L’atleta non la vedrà più. La scheda modello resta nella tua libreria.')} confirmLabel={t('Rimuovi')} onConfirm={() => { if (delCopy) e.mutate(delCopy.src.id, (db) => dropSheet(db, delCopy.sheet.slot, e.by())) }} onClose={() => setDelCopy(null)} />
    </>
  )
}

function AthleteStrength() {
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

export default function Strength() {
  return <AthleteStrength />
}
