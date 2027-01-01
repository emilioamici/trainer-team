import { useState } from 'react'
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CircleAlert,
  Cloud,
  CloudOff,
  Dumbbell,
  RefreshCw,
  Settings,
} from 'lucide-react'
import { t } from '../i18n'
import { timeAgo } from '../lib/dates'
import { useNotifications, type AppNotification } from '../lib/notifications'
import { useActive } from './common'
import { Sheet } from './ui'

/**
 * Stato della sincronizzazione, come in Clean Duo e Money Duo: solo l'icona (il testo è nel tooltip).
 * Sincronizzato = nuvola con la spunta verde; in corso = frecce che girano; accesso scaduto, offline o errore = cerchio rosso con «!»;
 * solo sul dispositivo (demo o non collegato) = nuvola barrata; modifiche da inviare = puntino.
 * Al tocco sincronizza (le frecce girano almeno 600 ms) o, se l'accesso è scaduto, si riconnette.
 */
export function SyncButton() {
  const { e, src } = useActive()
  const st = src ? e.statusOf(src.id) : null
  const [spinning, setSpinning] = useState(false)

  const isSyncing = st?.status === 'syncing' || spinning
  const isAuthErr = st?.status === 'auth' || e.authState === 'expired'
  const isProblem = isAuthErr || st?.status === 'offline' || st?.status === 'error'
  const isLocal = !st || st.status === 'local'
  const dirty = !!st && (st.dirty || st.status === 'pending')

  const text = isSyncing
    ? t('Sync…')
    : isAuthErr
      ? t('Riconnetti')
      : st?.status === 'offline'
        ? t('Offline')
        : st?.status === 'error'
          ? t('Errore di sincronizzazione')
          : isLocal
            ? t('Solo su questo dispositivo')
            : dirty
              ? t('Modifiche da inviare')
              : t('Sincronizzato')

  const handleClick = async () => {
    if (isAuthErr) {
      e.connect()
      return
    }
    if (spinning) return
    setSpinning(true)
    try {
      await Promise.all([Promise.resolve(e.syncAll()).catch(() => undefined), new Promise((r) => setTimeout(r, 600))])
    } finally {
      setSpinning(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      data-tour="sync"
      aria-label={t('Sincronizza')}
      title={text}
      data-status={st?.status ?? 'local'}
      className="icon-btn"
    >
      {isSyncing ? (
        <RefreshCw size={20} className="animate-spin text-warning" />
      ) : isProblem ? (
        <CircleAlert size={20} className="text-error" />
      ) : isLocal ? (
        <CloudOff size={20} />
      ) : (
        <span className="relative inline-flex">
          <Cloud size={20} />
          <Check size={11} strokeWidth={3.5} className="absolute -bottom-0.5 -right-1 text-success" />
        </span>
      )}
      {dirty && !isSyncing && !isProblem && (
        <span aria-hidden className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-warning" />
      )}
    </button>
  )
}

export function NotificationBell({ onClick }: { onClick: () => void }) {
  const { unread } = useNotifications()

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={onClick}
        data-tour="notifications"
        aria-label={unread ? t('Notifiche ({n} non lette)', { n: unread }) : t('Notifiche')}
        className="icon-btn"
      >
        <Bell size={20} />
      </button>
      {unread > 0 && (
        <span
          aria-hidden
          className="badge pointer-events-none absolute right-1 top-1"
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </span>
  )
}

/** Ingranaggio in alto a destra, ultimo della fila, come in Clean Duo e Money Duo. */
export function SettingsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour="settings"
      aria-label={t('Impostazioni')}
      title={t('Impostazioni')}
      className="icon-btn"
    >
      <Settings size={20} />
    </button>
  )
}

export function TopHeader({
  onOpenNotifications,
  onOpenSettings,
}: {
  onOpenNotifications: () => void
  onOpenSettings: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <SyncButton />
      <NotificationBell onClick={onOpenNotifications} />
      <SettingsButton onClick={onOpenSettings} />
    </div>
  )
}

function NotifIcon({ kind }: { kind: AppNotification['kind'] }) {
  switch (kind) {
    case 'feedback':
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-container text-on-success-container">
          <CheckCheck size={18} />
        </span>
      )
    case 'workout':
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <Dumbbell size={18} />
        </span>
      )
    default:
      return (
        <span className="icon-tile">
          <BellRing size={18} />
        </span>
      )
  }
}

export function NotificationCenter({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { notifications, unread, markRead, markAllRead, clearNotifications } = useNotifications()

  return (
    <Sheet open={open} onClose={onClose} title={t('Centro Notifiche')}>
      {notifications.length === 0 ? (
        <div className="py-10 text-center text-body-medium text-on-surface-variant">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant">
            <Bell size={24} />
          </span>
          <p className="text-title-medium text-on-surface">{t('Nessuna notifica')}</p>
          <p className="mx-auto mt-1 max-w-xs text-body-small">
            {t(
              'Qui riceverai gli aggiornamenti su feedback degli atleti e sincronizzazione.'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3 pb-2">
          <ul className="-mx-2 divide-y divide-outline-variant">
            {notifications.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className="flex w-full items-start gap-3 rounded-md px-2 py-3 text-left"
                  onClick={() => markRead(n.id)}
                >
                  <NotifIcon kind={n.kind} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-body-medium ${n.read ? 'text-on-surface' : 'font-semibold text-on-surface'}`}>
                      {n.title}
                    </span>
                    <span className="block text-body-small text-on-surface-variant">{n.body}</span>
                    <span className="mt-0.5 block text-label-small text-on-surface-variant">{timeAgo(n.at)}</span>
                  </span>
                  {!n.read && (
                    <span
                      className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                      aria-label={t('Non letta')}
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2 pt-2">
            <button
              type="button"
              className="btn btn-tonal flex-1"
              disabled={unread === 0}
              onClick={markAllRead}
            >
              <Check size={16} />
              {t('Segna tutte come lette')}
            </button>
            <button
              type="button"
              className="btn btn-text"
              onClick={clearNotifications}
            >
              {t('Svuota')}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
