import { Gift } from 'lucide-react'
import { lang } from '../i18n'
import { GIFT } from '../lib/gift'
import { Mascot } from './Mascot'
import { Background } from './ui'

/** La dedica di Natale (vedi lib/gift.ts): una volta, dopo la scelta della lingua e prima dell'accesso. */
export function GiftScreen({ onDone }: { onDone: () => void }) {
  const l = lang()
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-bg" role="dialog" aria-modal="true" aria-label={GIFT.title[l]}>
      <Background />
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <div className="mx-auto mb-5 flex items-end justify-center">
          <Mascot who="atleta" kind="bust" fade className="h-32 drop-shadow-lg" />
          <Mascot who="coach" kind="bust" fade className="-mx-3 h-40 drop-shadow-lg" />
          <Mascot who="atleta-f" kind="bust" fade className="h-32 drop-shadow-lg" />
        </div>
        <div className="glass-strong space-y-4 rounded-[2rem] p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand"><Gift size={26} /></span>
          <h1 className="text-3xl font-black leading-tight tracking-tight">{GIFT.title[l]}</h1>
          <p className="text-[15px] leading-relaxed text-muted">{GIFT.message[l]}</p>
          <p className="text-sm font-bold text-ink">{GIFT.from}</p>
          <button type="button" className="btn btn-primary w-full !py-3" onClick={onDone}>{GIFT.button[l]}</button>
        </div>
      </div>
    </div>
  )
}
