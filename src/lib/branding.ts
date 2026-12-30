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
    bg: 'bg-primary-container',
    text: 'text-on-primary-container',
    border: 'border-primary/30',
    badgeClass: 'bg-primary-container text-on-primary-container',
  },
  {
    id: 'yellow',
    name: 'Giallo',
    hex: '#eab308',
    bg: 'bg-warning-container',
    text: 'text-on-warning-container',
    border: 'border-warning/30',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  {
    id: 'emerald',
    name: 'Verde',
    hex: '#10b981',
    bg: 'bg-success-container',
    text: 'text-on-success-container',
    border: 'border-success/30',
    badgeClass: 'bg-success-container text-on-success-container',
  },
  {
    id: 'rose',
    name: 'Rosso',
    hex: '#f43f5e',
    bg: 'bg-error-container',
    text: 'text-on-error-container',
    border: 'border-error/30',
    badgeClass: 'bg-error-container text-on-error-container',
  },
  {
    id: 'purple',
    name: 'Viola',
    hex: '#a855f7',
    bg: 'bg-tertiary-container',
    text: 'text-on-tertiary-container',
    border: 'border-tertiary/30',
    badgeClass: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    id: 'orange',
    name: 'Arancio',
    hex: '#f97316',
    bg: 'bg-warning-container',
    text: 'text-on-warning-container',
    border: 'border-warning/30',
    badgeClass: 'bg-warning-container text-on-warning-container',
  },
  {
    id: 'cyan',
    name: 'Azzurro',
    hex: '#06b6d4',
    bg: 'bg-transfer-container',
    text: 'text-on-transfer-container',
    border: 'border-transfer/30',
    badgeClass: 'bg-transfer-container text-on-transfer-container',
  },
  {
    id: 'slate',
    name: 'Grigio',
    hex: '#64748b',
    bg: 'bg-surface-container-highest',
    text: 'text-on-surface-variant',
    border: 'border-outline-variant',
    badgeClass: 'bg-surface-container-highest text-on-surface-variant',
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
