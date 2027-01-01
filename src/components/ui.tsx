import { useEffect, useId, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ButtonHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Mascot } from './Mascot'
import { AnimatePresence, m, useDragControls } from 'framer-motion'
import { Check, ChevronDown, X, type LucideIcon } from 'lucide-react'
import { t } from '../i18n'
import { ACCELERATE, SPATIAL } from '../lib/motion'
import { useEngine } from '../state/store'

// ---------- sfondo M3 (nessun blob o vetro) ----------
export function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[45] bg-surface" style={{ height: 'env(safe-area-inset-top)' }} />
  )
}

// ---------- logo ----------
export function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`} role="img" aria-label="Training Plan">
      <Mascot who="coach" kind="bust" fade className="h-10 w-auto shrink-0" />
      <span className="block truncate text-title-large font-semibold tracking-tight text-on-surface">
        Training <span className="text-primary">Plan</span>
      </span>
    </div>
  )
}

export function EmptyState({ title, text, action }: { icon?: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-8 text-center">
      <Mascot kind="bust" fade className="mb-3 h-28" />
      <p className="text-title-medium text-on-surface">{title}</p>
      {text && <p className="mt-1 text-body-medium text-on-surface-variant">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <svg className="md-spinner shrink-0" width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="16" pathLength={100} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  )
}

// ---------- foglio (bottom sheet su telefono, dialog centrato da 600px) ----------
let activeSheetsCount = 0
let savedBodyOverflow = ''

function lockBody() {
  if (activeSheetsCount === 0) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  activeSheetsCount++
}

function unlockBody() {
  activeSheetsCount = Math.max(0, activeSheetsCount - 1)
  if (activeSheetsCount === 0) {
    document.body.style.overflow = savedBodyOverflow
  }
}

function useKeyboardArea(active: boolean): CSSProperties | null {
  const [area, setArea] = useState<CSSProperties | null>(null)
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!active || !vv) return
    const update = () => setArea(window.innerHeight - vv.height > 80 ? { top: vv.offsetTop, height: vv.height, bottom: 'auto' } : null)
    update()
    vv.addEventListener('resize', update); vv.addEventListener('scroll', update)
    return () => { vv.removeEventListener('resize', update); vv.removeEventListener('scroll', update); setArea(null) }
  }, [active])
  return area
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  headerExtra,
  footer,
  zIndex = 50,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  headerExtra?: ReactNode
  footer?: ReactNode
  zIndex?: number
}) {
  const controls = useDragControls()
  const keyboard = useKeyboardArea(open)
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    lockBody()
    return () => { unlockBody() }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 flex items-end justify-center md:items-center md:p-6"
          style={{ zIndex, ...(keyboard ?? {}) }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <m.div
            className="absolute inset-0 bg-scrim/[.32]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <m.div
            ref={panelRef}
            className="relative z-10 flex max-h-[92%] w-full flex-col overflow-hidden rounded-t-xl bg-surface-container-low outline-none [--tf-bg:var(--md-sys-color-surface-container-low)] md:max-h-full md:max-w-[560px] md:rounded-xl md:shadow-3"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0, transition: { duration: 0.2, ease: ACCELERATE } }}
            transition={SPATIAL}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose() }}
          >
            <div className="shrink-0">
              <div className="flex cursor-grab touch-none justify-center pb-2 pt-4 md:hidden" onPointerDown={(e) => controls.start(e)}>
                <div className="h-1 w-8 rounded-full bg-on-surface-variant/40" />
              </div>
              <div className="flex min-h-14 items-center gap-2 pb-2 pl-6 pr-2 md:pt-3">
                <h2 id={titleId} className="min-w-0 flex-1 truncate text-title-large text-on-surface">{title}</h2>
                <button type="button" className="icon-btn" onClick={onClose} aria-label={t('Chiudi')}><X size={22} /></button>
              </div>
              {headerExtra && <div className="border-b border-outline-variant px-6 pb-3">{headerExtra}</div>}
            </div>
            <div
              className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-4 pt-2 md:px-6"
              onFocusCapture={(e) => {
                const target = e.target as HTMLElement
                if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
                  setTimeout(() => { target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }) }, 280)
                }
              }}
            >
              {children}
            </div>
            {footer && <div className="pb-safe border-t border-outline-variant bg-surface-container-low px-4 pb-4 pt-3 md:px-6">{footer}</div>}
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Confirm({ open, title, text, confirmLabel, onConfirm, onClose, zIndex }: { open: boolean; title: string; text?: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; zIndex?: number }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} zIndex={zIndex}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-text" onClick={onClose}>{t('Annulla')}</button>
          <button type="button" className="btn btn-filled !bg-error !text-on-error" onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</button>
        </div>
      }>
      {text && <p className="text-body-medium text-on-surface-variant">{text}</p>}
    </Sheet>
  )
}

// ---------- accordion ----------
const accKey = (id: string) => `trainer:acc:${id}`
export function Accordion({ id, icon, title, summary, children, defaultOpen = false }: { id: string; icon: ReactNode; title: string; summary?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(() => { try { const v = localStorage.getItem(accKey(id)); return v === null ? defaultOpen : v === '1' } catch { return defaultOpen } })
  const toggle = () => { setOpen(!open); try { localStorage.setItem(accKey(id), open ? '0' : '1') } catch { /* ignora */ } }
  const cid = useId()
  return (
    <section className="card overflow-hidden">
      <button type="button" className="flex w-full items-center gap-3 p-4 text-left" onClick={toggle} aria-expanded={open} aria-controls={cid}>
        <span className="shrink-0 text-primary">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-title-medium text-on-surface">{title}</span>
          {!open && summary && <span className="block truncate text-body-small text-on-surface-variant">{summary}</span>}
        </span>
        <ChevronDown size={20} className={`shrink-0 text-on-surface-variant transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div id={cid} className="space-y-3 border-t border-outline-variant p-4">{children}</div>}
    </section>
  )
}

/** Sezione collassabile compatta (dentro fogli e schede). */
export function Fold({ id, icon, title, summary, children, defaultOpen = false }: { id: string; icon: ReactNode; title: string; summary?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(() => { try { const v = localStorage.getItem(accKey(id)); return v === null ? defaultOpen : v === '1' } catch { return defaultOpen } })
  const toggle = () => { setOpen(!open); try { localStorage.setItem(accKey(id), open ? '0' : '1') } catch { /* ignora */ } }
  const cid = useId()
  return (
    <section className="card-outlined overflow-hidden">
      <button type="button" className="flex min-h-12 w-full items-center gap-2.5 px-4 py-3 text-left" onClick={toggle} aria-expanded={open} aria-controls={cid}>
        <span className="shrink-0 text-primary">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-title-small text-on-surface">{title}</span>
          {!open && summary && <span className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-body-small text-on-surface-variant">{summary}</span>}
        </span>
        <ChevronDown size={18} className={`shrink-0 text-on-surface-variant transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div id={cid} className="space-y-3 border-t border-outline-variant p-4">{children}</div>}
    </section>
  )
}

// ---------- controlli M3 ----------
/** Switch di Material 3: binario 52x32, pallino che cresce quando è acceso con la spunta dentro. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`no-state relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors ${
        checked ? 'border-primary bg-primary' : 'border-outline bg-surface-container-highest'
      }`}
    >
      <span
        className={`flex items-center justify-center rounded-full transition-all ${
          checked
            ? 'h-6 w-6 translate-x-[22px] bg-on-primary text-primary'
            : 'h-4 w-4 translate-x-1.5 bg-outline text-transparent'
        }`}
      >
        {checked && <Check size={14} strokeWidth={3} aria-hidden />}
      </span>
    </button>
  )
}

/** Segmented button di Material 3: contorno unico, segmenti divisi da una linea; scelto = secondary-container con spunta. */
export function Segmented<V extends string>({ value, options, onChange }: { id?: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => {
        const on = value === o.value
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} onClick={() => onChange(o.value)} data-inset-focus className="seg-btn">
            {on && <Check size={18} aria-hidden className="shrink-0" />}
            <span className="truncate">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Chip di filtro M3: 32px, angolo 8px; la spunta prende il posto dell'icona quando selezionato. */
export function Chip({ selected, icon, className = '', children, ...rest }: { selected?: boolean; icon?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={rest.role ? undefined : !!selected} {...rest} className={`chip ${icon || selected ? '!pl-2' : ''} ${selected ? 'chip-selected' : ''} ${className}`}>
      {selected ? <Check size={18} aria-hidden /> : icon}{children}
    </button>
  )
}

type FieldProps = { label?: string; helper?: ReactNode; error?: string; code?: boolean }
function FieldShell({ id, label, helper, error, float, className = '', children }: FieldProps & { id: string; float?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`w-full min-w-0 ${label ? 'pt-1.5' : ''} ${label ? '' : 'tf-nolabel'} ${error ? 'tf-error' : ''} ${className}`}>
      <div className="tf" data-float={float ? '' : undefined}>
        {children}
        {label && <label className="tf-label" htmlFor={id}>{label}</label>}
        <fieldset aria-hidden className="tf-outline">{label && <legend data-label={label} />}</fieldset>
      </div>
      {(error || helper) && <p className="tf-help" id={`${id}-help`}>{error || helper}</p>}
    </div>
  )
}

export function TextField({ label, helper, error, code, className, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId(); const id = rest.id ?? auto
  const float = ['date', 'time', 'datetime-local'].includes(rest.type ?? '')
  return (
    <FieldShell id={id} label={label} helper={helper} error={error} float={float} className={className}>
      <input {...rest} id={id} placeholder={rest.placeholder || ' '} aria-invalid={error ? true : undefined} aria-describedby={error || helper ? `${id}-help` : undefined} className={`tf-input ${code ? 'tf-code' : ''}`} />
    </FieldShell>
  )
}

export function TextArea({ label, helper, error, code, className, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId(); const id = rest.id ?? auto
  return (
    <FieldShell id={id} label={label} helper={helper} error={error} className={className}>
      <textarea {...rest} id={id} placeholder={rest.placeholder || ' '} aria-describedby={error || helper ? `${id}-help` : undefined} className={`tf-input ${code ? 'tf-code' : ''}`} />
    </FieldShell>
  )
}

export function SelectField({ label, helper, error, code, className, children, ...rest }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId(); const id = rest.id ?? auto
  return (
    <FieldShell id={id} label={label} helper={helper} error={error} float className={className}>
      <select {...rest} id={id} aria-describedby={error || helper ? `${id}-help` : undefined} className={`tf-input truncate !pr-11 ${code ? 'tf-code' : ''}`}>{children}</select>
      <ChevronDown size={20} aria-hidden className="pointer-events-none absolute right-3 top-[1.125rem] text-on-surface-variant" />
    </FieldShell>
  )
}

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block"><span className="label">{label}</span>{children}</label>
)

export const Badge = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-0.5 text-label-small ${className}`}>{children}</span>
)

export const Notice = ({ kind, children }: { kind: 'exp' | 'inc' | 'warn' | 'trf'; children: ReactNode }) => {
  const c = {
    exp: 'bg-error-container text-on-error-container',
    inc: 'bg-success-container text-on-success-container',
    warn: 'bg-warning-container text-on-warning-container',
    trf: 'bg-transfer-container text-on-transfer-container',
  }[kind]
  return <p className={`rounded-md p-3 text-body-medium ${c}`}>{children}</p>
}

export const OptionRow = ({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className={`option ${selected ? 'option-selected' : ''}`}>
    <div className="min-w-0 flex-1">{children}</div>
    {selected && <Check size={20} className="shrink-0 text-primary" />}
  </button>
)

// ---------- avvisi (Snackbar M3) ----------
export function ToastHost() {
  const e = useEngine()
  const [shown, setShown] = useState<typeof e.toast>(null)
  useEffect(() => {
    if (!e.toast) return
    setShown(e.toast)
    const id = setTimeout(() => setShown(null), 4000)
    return () => clearTimeout(id)
  }, [e.toast])
  const color = shown?.kind === 'err' ? 'bg-error-container text-on-error-container' : 'bg-inverse-surface text-inverse-on-surface'
  return (
    <div className="pointer-events-none fixed inset-x-4 top-0 z-[70] flex justify-center pt-safe">
      <AnimatePresence>
        {shown && (
          <m.div
            key={shown.id}
            role="status"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 12, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={SPATIAL}
            className={`pointer-events-auto max-w-md rounded-sm px-4 py-3 text-body-medium shadow-3 ${color}`}
          >
            {shown.msg}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Elemento fisso rispetto alla finestra (es. il FAB), fuori dalla pagina animata. */
export const Fixed = ({ children }: { children: ReactNode }) => createPortal(children, document.body)

export const PageHeader = ({
  title,
  sub,
  action,
  showLogo = false,
}: {
  title: string
  sub?: string
  action?: ReactNode
  showLogo?: boolean
}) => (
  <header className="pb-3 pt-2">
    {showLogo && (
      <div className="flex items-center justify-between gap-3 pb-2 pt-1">
        <Logo />
      </div>
    )}
    <div className="flex items-center justify-between gap-3">
      <h1 className="min-w-0 flex-1 text-headline-medium font-semibold text-on-surface">{title}</h1>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    {sub && <p className="mt-0.5 truncate text-body-medium text-on-surface-variant">{sub}</p>}
  </header>
)
