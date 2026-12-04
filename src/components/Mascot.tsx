import { mascotFileOf } from '../lib/mascots'
import { useNostalgia } from '../lib/nostalgia'
import { useEngine } from '../state/store'

export type MascotWho = 'atleta' | 'atleta-f' | 'coach' | 'nostalgia' | (string & {})

/** Le mascotte di Trainer Team. `auto` sceglie in base al ruolo: coach = cappellino e occhiali; atleta = quella che il coach ha scelto per lui nel piano attivo (predefinita: Ragazzo). */
export function Mascot({
  who = 'auto',
  kind = 'full',
  className = '',
  fade = false,
  alt = '',
}: {
  who?: MascotWho | 'auto'
  kind?: 'full' | 'bust'
  className?: string
  /** solo mezzobusto: sfuma il taglio in basso */
  fade?: boolean
  alt?: string
}) {
  const e = useEngine()
  const nostalgia = useNostalgia()
  let w: MascotWho = who === 'auto' ? (e.role === 'coach' ? 'coach' : mascotFileOf(e.activeDb()?.athlete.sport, e.activeDb()?.athlete.mascot)) : who
  if (nostalgia && w === 'coach') w = 'nostalgia' // Modalità Nostalgia: la mascotte del coach cambia
  return (
    <img
      src={`${import.meta.env.BASE_URL}brand/mascot-${w}${kind === 'bust' ? '-bust' : ''}.webp`}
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
