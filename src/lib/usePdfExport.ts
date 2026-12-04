import { useState } from 'react'
import { t } from '../i18n'
import { savePdf } from './files'
import { detectPlatform } from './walkthrough'

export interface PdfJob { blob: Blob; name: string }

/**
 * Crea un PDF e lo consegna. Su computer lo scarica subito; su telefono/tablet il foglio di condivisione (Stampa, Salva su File…)
 * vuole un gesto diretto dell'utente, quindi si prepara il PDF e un secondo tocco («ready») lo salva o condivide.
 * `key` distingue i PDF (es. «piano», «presenze», l'id di un allenamento) per mostrare lo stato giusto accanto a ciascun pulsante.
 */
export function usePdfExport() {
  const [busy, setBusy] = useState<string | null>(null)
  const [ready, setReady] = useState<(PdfJob & { key: string }) | null>(null)
  const [error, setError] = useState('')
  const make = async (key: string, build: () => Promise<PdfJob>) => {
    if (busy) return
    setBusy(key); setError(''); setReady(null)
    try {
      const job = await build()
      if (detectPlatform() === 'other') await savePdf(job.name, job.blob)
      else setReady({ ...job, key })
    } catch { setError(t('Non sono riuscito a creare il PDF. Riprova.')) } finally { setBusy(null) }
  }
  const save = () => { if (ready) void savePdf(ready.name, ready.blob) }
  return { busy, ready, error, make, save, reset: () => { setReady(null); setError('') } }
}
