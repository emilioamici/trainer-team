import type { StravaActivity, StravaLap } from '../lib/stravaMap'
import { getToken } from './googleDriveService'
import { health, WorkerError, workerPost, workerUrl } from './workerService'

/** Strava (sola lettura) tramite il Worker: il segreto dell'app e i token restano sul server. */
export const stravaAvailable = async (): Promise<boolean> => !!(await health())?.strava

const bearer = (): string => {
  const t = getToken()
  if (!t) throw new WorkerError(401, 'Accedi con Google per usare Strava')
  return t
}

export const stravaStatus = (): Promise<{ connected: boolean; name: string }> => workerPost('/strava/status', bearer())

/** Porta l'utente sulla pagina di autorizzazione di Strava; al ritorno l'indirizzo contiene #strava=ok. */
export const connectStrava = async (): Promise<void> => {
  const r = await workerPost<{ url: string }>('/strava/connect', bearer(), { return: location.origin + import.meta.env.BASE_URL })
  location.href = r.url
}

export const disconnectStrava = (): Promise<unknown> => workerPost('/strava/disconnect', bearer())
export const listActivities = async (date: string): Promise<StravaActivity[]> => (await workerPost<{ activities: StravaActivity[] }>('/strava/activities', bearer(), { date })).activities
export const activityLaps = async (id: number): Promise<StravaLap[]> => (await workerPost<{ laps: StravaLap[] }>('/strava/laps', bearer(), { id })).laps

export type StravaReturn = 'ok' | 'denied' | 'scope' | 'exchange'
/** Al ritorno da Strava l'indirizzo contiene #strava=ok oppure #strava_error=…: lo si legge e lo si toglie dalla barra. */
export const captureStrava = (): StravaReturn | null => {
  const ok = /[#&]strava=ok\b/.test(location.hash)
  const err = /[#&]strava_error=(\w+)/.exec(location.hash)
  if (!ok && !err) return null
  try { history.replaceState(null, '', location.pathname + location.search) } catch { /* ignora */ }
  if (ok) return 'ok'
  return err![1] === 'denied' || err![1] === 'scope' ? (err![1] as StravaReturn) : 'exchange'
}

export const stravaConfigured = () => !!workerUrl()
