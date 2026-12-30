import { useState } from 'react'
import { t } from '../i18n'
import { installStep, type Platform } from '../lib/walkthrough'
import { useInstallState } from '../lib/install'
import { Segmented, Sheet } from './ui'

/** Come aggiungere l'app alla schermata Home (iPhone/iPad e Android), con le stesse istruzioni del tour. */
export function InstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { platform } = useInstallState()
  const step = installStep(platform)
  const [picked, setPicked] = useState<Platform | null>(null)
  const cur = step.tabs?.find((x) => x.id === (picked ?? step.defaultTab)) ?? step.tabs?.[0]
  return (
    <Sheet open={open} onClose={onClose} zIndex={60} title={t('Aggiungi alla schermata Home')}>
      <div className="space-y-4 px-5 pb-4">
        <p className="text-sm text-on-surface-variant">{step.body}</p>
        {step.tabs && cur && (
          <>
            <Segmented value={cur.id} onChange={(v) => setPicked(v)} options={step.tabs.map((x) => ({ value: x.id, label: x.label }))} />
            <ol className="space-y-2">
              {cur.steps.map((s, k) => (
                <li key={s} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary-container text-[11px] font-bold text-primary">{k + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </>
        )}
        <p className="rounded-xl bg-surface-container-high p-3 text-xs text-on-surface-variant">{t('Su iPhone l’app aggiunta alla Home parte da zero: dovrai scegliere di nuovo la lingua e accedere a Google. È normale, perché Safari e l’app sulla Home non condividono i dati.')}</p>
        <button type="button" className="btn btn-tonal w-full" onClick={onClose}>{t('Chiudi')}</button>
      </div>
    </Sheet>
  )
}
