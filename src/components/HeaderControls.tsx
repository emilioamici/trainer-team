import { useState } from 'react'
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Cloud,
  CloudOff,
  Dumbbell,
  Loader2,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react'
import { t } from '../i18n'
import { timeAgo } from '../lib/dates'
import { useNotifications, type AppNotification } from '../lib/notifications'
import { useActive } from './common'
import { Mascot } from './Mascot'
import { useEngine } from '../state/store'
import { Sheet } from './ui'

export function SyncPill() {
  const { e, src } = useActive()
  const st = src ? e.statusOf(src.id) : null
  const [spinning, setSpinning] = useState(false)

  const isSyncing = st?.status === 'syncing' || spinning
  const isAuthErr = st?.status === 'auth' || e.authState === 'expired'
  const isOffline = st?.status === 'offline'

  const handleClick = async () => {
    if (isAuthErr) {
      e.connect()
      return
    }
    setSpinning(true)
    try {
      await e.syncAll()
    } finally {
      setTimeout(() => setSpinning(false), 600)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      data-tour="sync"
      aria-label={t('Sincronizza')}
      className={`group flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-label-medium transition-colors ${
        isAuthErr
          ? 'border-transparent bg-warning-container text-on-warning-container'
          : isOffline
            ? 'border-outline-variant bg-surface-container-high text-on-surface-variant'
            : 'border-outline-variant bg-surface-container-low text-on-surface'
      }`}
    >
      {isSyncing ? (
        <Loader2 size={14} className="animate-spin text-primary" />
      ) : isAuthErr ? (
        <TriangleAlert size={14} className="text-on-warning-container" />
      ) : isOffline ? (
        <CloudOff size={14} className="text-on-surface-variant" />
      ) : (
        <Cloud size={14} className="text-primary" />
      )}
      <span className="hidden min-[420px]:inline">
        {isSyncing
          ? t('Sync…')
          : isAuthErr
            ? t('Riconnetti')
            : isOffline
              ? t('Offline')
              : t('Sync now')}
      </span>
      <RefreshCw
        size={12}
        className={`opacity-70 transition group-hover:opacity-100 ${isSyncing ? 'animate-spin' : ''}`}
      />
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

export function SettingsButton({ onClick }: { onClick: () => void }) {
  const e = useEngine()
  const isCoach = e.role === 'coach'
  const initial = (e.activeDb()?.athlete.name || e.account?.email || '').trim().charAt(0).toUpperCase()
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour="settings"
      aria-label={t('Impostazioni')}
      className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-secondary-container text-title-small font-semibold text-on-secondary-container"
    >
      {isCoach ? <Mascot who="coach" kind="face" className="h-full w-full scale-110 object-cover" /> : <span aria-hidden>{initial || '?'}</span>}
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
      <SyncPill />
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
