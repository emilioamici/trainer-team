import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import Strength from './pages/Strength'
import { BottomNav, NavDrawer, NavRail, type Tab } from './components/BottomNav'
import { Background, Logo, ToastHost } from './components/ui'
import { NotificationCenter, TopHeader } from './components/HeaderControls'
import { SettingsSheet } from './pages/Profile'
import { isLangChosen, t, useLangPref } from './i18n'
import { Gate } from './components/Gate'
import { LanguageGate } from './components/LanguageGate'
import { InstallBanner, startVisitCount } from './components/InstallBanner'
import { InstallSheet } from './components/InstallSheet'
import { AutoUpdate } from './components/AutoUpdate'
import { ACCELERATE, DECELERATE } from './lib/motion'
import { Walkthrough } from './components/Walkthrough'
import { shouldAutoStartTour, type TourTab } from './lib/walkthrough'
import Plan from './pages/Plan'
import Team from './pages/Team'
import Today from './pages/Today'
import { captureStrava } from './services/stravaService'
import { pickSpreadsheet } from './services/googleSheetsService'
import { useEngine } from './state/store'
import { WhatsNew } from './components/WhatsNew'
import { CHANGELOG, type ChangelogEntry } from './lib/changelog'
import { markVersionSeen, pendingWhatsNew } from './lib/version'
import { Mascot } from './components/Mascot'

export default function App() {
  const e = useEngine()
  const lang = useLangPref()
  const [tab, setTab] = useState<Tab>('today')
  const [planDate, setPlanDate] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(() => !isLangChosen())
  const [installOpen, setInstallOpen] = useState(false)
  useState(() => { startVisitCount() })
  const [tourOpen, setTourOpen] = useState(() => shouldAutoStartTour())
  const [news, setNews] = useState<ChangelogEntry[]>(pendingWhatsNew)
  const closeNews = () => { markVersionSeen(); setNews([]) }
  const startTour = () => { setSettingsOpen(false); setPlanDate(null); setTab('today'); setTourOpen(true) }

  const scroller = useRef<HTMLDivElement>(null)
  const [navHidden, setNavHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const lastY = useRef(0)

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    const y = Math.max(0, Math.min(el.scrollTop, el.scrollHeight - el.clientHeight))
    setScrolled(y > 4)
    if (Math.abs(y - lastY.current) <= 6 && y >= 80) return
    setNavHidden(y >= 80 && y > lastY.current)
    lastY.current = y
  }

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    lastY.current = 0
    setNavHidden(false)
    setScrolled(false)
  }, [tab])

  useEffect(() => {
    const r = captureStrava()
    if (!r) return
    if (r === 'ok') { e.notify(t('Strava collegato')); return }
    e.notify(r === 'denied' ? t('Collegamento a Strava annullato.') : r === 'scope' ? t('Per collegare Strava serve il permesso di leggere le attività.') : t('Collegamento a Strava non riuscito.'), 'err')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const gate = e.gateMode()
  const showGate = !langOpen && !!gate
  const showTour = !langOpen && !gate && e.ready && tourOpen
  const showNews = !langOpen && !gate && !tourOpen && e.ready && news.length > 0
  const calm = !(langOpen || gate || tourOpen || showNews || settingsOpen || installOpen)
  const tabNow: Tab = tab
  const goPlan = (date?: string) => {
    setPlanDate(date ?? null)
    setTab('plan')
  }
  const selectTab = (next: Tab) => {
    setPlanDate(null)
    setTab(next)
  }

  const pickSheetFromBanner = async () => {
    try {
      const picked = await pickSpreadsheet()
      if (picked) {
        const count = await e.setSpreadsheet(picked.id, picked.name)
        e.notify(count > 0 ? t('Foglio collegato!') : t('Foglio collegato, ma non trovo allenamenti: servono la colonna «Data» e la colonna «Allenamento previsto» compilate.'), count > 0 ? undefined : 'err')
      }
    } catch (err) {
      e.notify(err instanceof Error ? err.message : t('Impossibile aprire Google Drive. Usa le Impostazioni per incollare il link.'), 'err')
      setSettingsOpen(true)
    }
  }

  return (
    <>
      <Background />
      <ToastHost />
      {langOpen && <LanguageGate onDone={() => setLangOpen(false)} />}
      {showGate && gate && <Gate mode={gate} />}
      {!e.ready ? (
        <div className="flex h-full items-center justify-center bg-surface text-body-medium text-on-surface-variant">…</div>
      ) : (
        <div key={lang} className="flex h-full w-full items-stretch bg-surface">
          <NavRail tab={tabNow} onChange={selectTab} role={e.role} />
          <NavDrawer tab={tabNow} onChange={selectTab} role={e.role} />

          <div data-nav-hidden={navHidden || undefined} className="relative h-full min-w-0 flex-1 overflow-hidden bg-surface">
            <div ref={scroller} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-4 pb-32 md:px-6 md:pb-12">
              <div className="mx-auto max-w-4xl">
                <header
                  className={`sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 px-4 pb-2 pt-safe transition-colors md:-mx-6 md:px-6 ${
                    scrolled ? 'bg-surface-container' : 'bg-surface'
                  }`}
                >
                  <div className="flex min-w-0 items-center py-2">
                    <Logo className="lg:hidden" />
                  </div>
                  <div className="py-2">
                    <TopHeader
                      onOpenNotifications={() => setNotifOpen(true)}
                      onOpenSettings={() => setSettingsOpen(true)}
                    />
                  </div>
                </header>

                {tab === 'today' && <InstallBanner calm={calm} onHowTo={() => setInstallOpen(true)} />}
                {e.isAuthed() && !e.sheetId && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-primary-container p-4 text-on-primary-container">
                    <div className="flex items-center gap-3 min-w-0">
                      <Mascot who="coach" kind="bust" className="h-12 w-12 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-title-small font-bold">{t('Collega il tuo Google Sheet')}</div>
                        <div className="text-body-small opacity-90">{t('Scegli il file dal tuo Google Drive per caricare il programma e salvare i feedback.')}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={pickSheetFromBanner}
                        className="rounded-full bg-primary px-4 py-2 text-label-large font-bold text-on-primary shadow-sm"
                      >
                        {t('Scegli da Drive')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="rounded-full bg-surface-container-high px-3 py-2 text-label-medium font-semibold text-on-surface"
                      >
                        {t('Link')}
                      </button>
                    </div>
                  </div>
                )}
                <AnimatePresence mode="wait" initial={false}>
                  <m.main
                    key={tabNow}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: DECELERATE } }}
                    exit={{ opacity: 0, transition: { duration: 0.1, ease: ACCELERATE } }}
                  >
                    {tab === 'today' && <Today onGoPlan={goPlan} />}
                    {tab === 'plan' && <Plan initialDate={planDate} />}
                    {tab === 'strength' && <Strength />}
                    {tabNow === 'team' && <Team onOpenPlan={goPlan} />}
                  </m.main>
                </AnimatePresence>
              </div>
            </div>
            <BottomNav tab={tabNow} onChange={selectTab} role={e.role} />
          </div>
        </div>
      )}
      <NotificationCenter open={notifOpen} onClose={() => setNotifOpen(false)} />
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenTour={startTour}
        onOpenNews={() => setNews(CHANGELOG.slice(0, 3))}
        onOpenInstall={() => setInstallOpen(true)}
      />
      <InstallSheet open={installOpen} onClose={() => setInstallOpen(false)} />
      <WhatsNew open={showNews} entries={news} onClose={closeNews} />
      <AutoUpdate calm={calm} />
      <Walkthrough open={showTour} role={e.role} tab={tabNow as TourTab} onTab={(x) => { setPlanDate(null); setTab(x === 'athletes' ? 'team' : x) }} onClose={() => setTourOpen(false)} />
    </>
  )
}
