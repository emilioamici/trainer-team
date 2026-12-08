import { useEffect, useRef, useState } from 'react'
import { Copy, Download, FileUp, Loader2, Wand2 } from 'lucide-react'
import { lang, t } from '../i18n'
import { copyText, downloadJSON, readFileText } from '../lib/files'
import { buildSheetsPrompt, exportSheets, parseSheetsFile } from '../lib/sheetsIO'
import { aiAvailable, convertWithAi } from '../services/aiService'
import { getToken } from '../services/googleDriveService'
import { WorkerError } from '../services/workerService'
import { useEngine } from '../state/store'
import { isXlsx, listXlsxSheets } from '../services/xlsx'
import { ExcelSheetsPicker, type PendingXlsx } from './ExcelSheetsPicker'
import { Notice, Sheet } from './ui'

/** Coach: importa le schede di potenziamento da un file (anche Excel/PDF/foto con l'AI) o da un JSON, ed esporta la libreria. */
export function SheetsImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const e = useEngine()
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [aiOn, setAiOn] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiLeft, setAiLeft] = useState('')
  const [pendingXlsx, setPendingXlsx] = useState<PendingXlsx | null>(null)
  const aiFile = useRef<HTMLInputElement>(null)
  const jsonFile = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setText(''); setErr(''); void aiAvailable().then(setAiOn) } }, [open])

  const library = e.templates().filter((x) => x.discipline === 'potenziamento')

  const runAi = async (f: File, only?: string[]) => {
    setErr('')
    const token = getToken()
    if (!token) { setErr(t('Accedi con Google per usare l’AI.')); return }
    if (!only && isXlsx(f)) {
      try { const list = await listXlsxSheets(f); if (list.length > 1) { setPendingXlsx({ file: f, list }); return } } catch (x) { setErr(x instanceof Error ? x.message : String(x)); return }
    }
    setAiBusy(true)
    try {
      const r = await convertWithAi(f, buildSheetsPrompt(lang()), token, { sheets: only })
      setText(r.text)
      setAiLeft(t('Importazioni AI rimaste questo mese: {n} su {tot}', { n: r.remaining, tot: r.limit }))
      if (r.truncated) setErr(t('Il file è molto lungo: la risposta dell’AI si è interrotta e mancano delle parti. Importa un periodo più breve alla volta (per esempio un trimestre).'))
      e.notify(t('Fatto: controlla il JSON qui sotto, poi premi «Importa le schede»'))
    } catch (x) { setErr(x instanceof WorkerError ? x.message : x instanceof Error ? x.message : String(x)) }
    finally { setAiBusy(false) }
  }

  const doImport = () => {
    setErr('')
    try {
      const { sheets, skipped } = parseSheetsFile(text)
      if (!sheets.length) { setErr(t('Nessuna scheda valida nel file: servono un nome e almeno un esercizio.')); return }
      for (const s of sheets) e.saveTemplateRaw(s)
      e.notify(skipped ? t('Importate {n} schede ({s} saltate)', { n: sheets.length, s: skipped }) : sheets.length === 1 ? t('Importata 1 scheda') : t('Importate {n} schede', { n: sheets.length }))
      onClose()
    } catch (x) { setErr(x instanceof Error ? x.message : String(x)) }
  }

  return (
    <Sheet open={open} onClose={onClose} zIndex={60} title={t('Importa schede')}>
      <ExcelSheetsPicker pending={pendingXlsx} onClose={() => setPendingXlsx(null)} onConfirm={(names) => { const f = pendingXlsx?.file; setPendingXlsx(null); if (f) void runAi(f, names) }} />
      <div className="space-y-3 px-5 pb-4" data-testid="sheets-import">
        {aiOn && (
          <div className="space-y-2 rounded-2xl bg-brand/10 p-3">
            <input ref={aiFile} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.txt,.csv,.xlsx,.md,.html,image/*,application/pdf"
              onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void runAi(f) }} />
            <button type="button" className="btn btn-primary w-full" disabled={aiBusy} onClick={() => aiFile.current?.click()}>
              {aiBusy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
              {aiBusy ? t('Sto leggendo il file…') : t('Converti un file con l’AI')}
            </button>
            <p className="text-xs text-muted">{t('Scegli un PDF, una foto, un CSV o un file Excel con le schede: il risultato compare qui sotto per un controllo.')}</p>
            {aiLeft && <p className="text-xs font-semibold">{aiLeft}</p>}
          </div>
        )}
        <button type="button" className="btn btn-soft w-full" onClick={async () => e.notify((await copyText(buildSheetsPrompt(lang()))) ? t('Prompt copiato: incollalo nella tua AI e allega il file') : t('Copia non riuscita'))}>
          <Copy size={16} />{t('Copia il prompt per l’AI')}
        </button>
        <textarea className="input min-h-32 font-mono !text-xs" value={text} aria-label={t('JSON delle schede')} placeholder={t('Incolla qui il JSON delle schede…')} onChange={(ev) => setText(ev.target.value)} />
        <input ref={jsonFile} type="file" hidden accept="application/json,.json" onChange={async (ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) setText(await readFileText(f)) }} />
        <button type="button" className="btn btn-soft w-full" onClick={() => jsonFile.current?.click()}><FileUp size={16} />{t('Scegli un file JSON')}</button>
        {err && <Notice kind="warn">{err}</Notice>}
        <button type="button" className="btn btn-primary w-full !py-3" disabled={!text.trim()} onClick={doImport}>{t('Importa le schede')}</button>
        {library.length > 0 && (
          <button type="button" className="btn btn-ghost w-full" onClick={() => downloadJSON('trainer-schede-potenziamento.json', exportSheets(library))}>
            <Download size={16} />{t('Esporta le tue schede ({n})', { n: library.length })}
          </button>
        )}
        <p className="text-xs text-muted">{t('Le schede importate si aggiungono alla tua libreria: poi le condividi con gli atleti come scheda 1, 2 o 3.')}</p>
      </div>
    </Sheet>
  )
}
