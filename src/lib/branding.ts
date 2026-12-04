import {
  Activity,
  Crown,
  Dumbbell,
  Flame,
  Footprints,
  Sparkles,
  Target,
  Trophy,
  User,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export interface GroupColorOption {
  id: string
  name: string
  hex: string
  bg: string
  text: string
  border: string
  badgeClass: string
}

export interface GroupIconOption {
  id: string
  label: string
  icon: LucideIcon
}

export const GROUP_COLORS: GroupColorOption[] = [
  {
    id: 'blue',
    name: 'Blu',
    hex: '#2563eb',
    bg: 'bg-blue-500/15',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/30',
    badgeClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  },
  {
    id: 'yellow',
    name: 'Giallo',
    hex: '#eab308',
    bg: 'bg-yellow-500/15',
    text: 'text-yellow-600 dark:text-yellow-400',
    border: 'border-yellow-500/30',
    badgeClass: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400',
  },
  {
    id: 'emerald',
    name: 'Verde',
    hex: '#10b981',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'rose',
    name: 'Rosso',
    hex: '#f43f5e',
    bg: 'bg-rose-500/15',
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  },
  {
    id: 'purple',
    name: 'Viola',
    hex: '#a855f7',
    bg: 'bg-purple-500/15',
    text: 'text-purple-600 dark:text-purple-400',
    border: 'border-purple-500/30',
    badgeClass: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
  },
  {
    id: 'orange',
    name: 'Arancio',
    hex: '#f97316',
    bg: 'bg-orange-500/15',
    text: 'text-orange-600 dark:text-orange-400',
    border: 'border-orange-500/30',
    badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
  },
  {
    id: 'cyan',
    name: 'Azzurro',
    hex: '#06b6d4',
    bg: 'bg-cyan-500/15',
    text: 'text-cyan-600 dark:text-cyan-400',
    border: 'border-cyan-500/30',
    badgeClass: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
  },
  {
    id: 'slate',
    name: 'Grigio',
    hex: '#64748b',
    bg: 'bg-slate-500/15',
    text: 'text-slate-600 dark:text-slate-400',
    border: 'border-slate-500/30',
    badgeClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-400',
  },
]

export const GROUP_ICONS: GroupIconOption[] = [
  { id: 'users', label: 'Gruppo', icon: Users },
  { id: 'trophy', label: 'Trofeo', icon: Trophy },
  { id: 'flame', label: 'Intensità', icon: Flame },
  { id: 'zap', label: 'Velocità', icon: Zap },
  { id: 'dumbbell', label: 'Forza', icon: Dumbbell },
  { id: 'target', label: 'Precisione', icon: Target },
  { id: 'crown', label: 'Pro Elite', icon: Crown },
  { id: 'sparkles', label: 'Talenti U12', icon: Sparkles },
  { id: 'footprints', label: 'Footwork', icon: Footprints },
  { id: 'activity', label: 'Atletica', icon: Activity },
]

export function getGroupColor(colorId?: string, isGroup = true): GroupColorOption {
  if (colorId) {
    const found = GROUP_COLORS.find((c) => c.id === colorId)
    if (found) return found
  }
  return isGroup ? GROUP_COLORS[0] : GROUP_COLORS[1]
}

export function getGroupIcon(iconId?: string, isGroup = true): LucideIcon {
  if (iconId) {
    const found = GROUP_ICONS.find((i) => i.id === iconId)
    if (found) return found.icon
  }
  return isGroup ? Users : User
}
