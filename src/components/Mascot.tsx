import { mascotFileOf } from '../lib/mascots'
import { useEngine } from '../state/store'

export type MascotWho = 'atleta' | 'atleta-f' | 'coach' | (string & {})

/** Le mascotte di Trainer Team. `auto` sceglie in base al ruolo: coach = con la felpa; atleta = quella che il coach ha scelto per lui nel piano attivo (predefinita: Ragazzo). */
export function Mascot({
  who = 'auto',
  kind = 'full',
  className = '',
  fade = false,
  alt = '',
}: {
  who?: MascotWho | 'auto'
  kind?: 'full' | 'bust' | 'face'
  className?: string
  /** solo mezzobusto: sfuma il taglio in basso */
  fade?: boolean
  alt?: string
}) {
  const e = useEngine()
  let w: MascotWho = who === 'auto' ? (e.role === 'coach' ? 'coach' : mascotFileOf(e.activeDb()?.athlete.sport, e.activeDb()?.athlete.mascot)) : who
  return (
    <img
      src={`${import.meta.env.BASE_URL}brand/mascot-${w}${kind === 'bust' ? '-bust' : kind === 'face' ? '-face' : ''}.webp`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={`select-none object-contain ${className}`}
      style={fade && kind === 'bust' ? { WebkitMaskImage: 'linear-gradient(to bottom, #000 72%, transparent)', maskImage: 'linear-gradient(to bottom, #000 72%, transparent)' } : undefined}
    />
  )
}

/** Le quattro mascotte degli sport (ragazzo e ragazza alternati), in fila: per le schermate d'accesso dell'atleta. */
const LOGIN_SPORTS = ['corsa', 'palestra-f', 'hyrox', 'spartan-f']
export function SportMascots({ className = 'h-28' }: { className?: string }) {
  return (
    <div className="flex items-end justify-center" data-testid="sport-mascots">
      {LOGIN_SPORTS.map((w, i) => <Mascot key={w} who={w} kind="bust" fade className={`${className} w-auto ${i ? '-ml-8' : ''} drop-shadow-lg`} />)}
    </div>
  )
}
