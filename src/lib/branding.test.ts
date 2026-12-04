import { describe, expect, it } from 'vitest'
import {
  findScheduleConflicts,
  formatSchedule,
  getGroupColor,
  getGroupIcon,
  parseScheduleToSlots,
  sortScheduleSlots,
  type ScheduleSlot,
} from './branding'

describe('branding & schedule helpers', () => {
  it('formats schedule slots correctly and sorts chronologically', () => {
    const slots: ScheduleSlot[] = [
      { id: '1', day: 'Venerdì', startTime: '15:30', endTime: '17:00' },
      { id: '2', day: 'Martedì', startTime: '16:00', endTime: '17:30' },
      { id: '3', day: 'Lunedì', startTime: '14:00', endTime: '15:30' },
    ]
    expect(formatSchedule(slots)).toBe('Lun 14:00-15:30, Mar 16:00-17:30, Ven 15:30-17:00')
  })

  it('sorts schedule slots from Monday to Sunday', () => {
    const slots: ScheduleSlot[] = [
      { id: '1', day: 'Domenica', startTime: '10:00', endTime: '11:30' },
      { id: '2', day: 'Mercoledì', startTime: '15:00', endTime: '16:30' },
      { id: '3', day: 'Lunedì', startTime: '16:00', endTime: '17:30' },
    ]
    const sorted = sortScheduleSlots(slots)
    expect(sorted.map((s) => s.day)).toEqual(['Lunedì', 'Mercoledì', 'Domenica'])
  })

  it('parses text schedule into slots', () => {
    const parsed = parseScheduleToSlots('Lun 15:30-17:00, Ven 16:00-17:30')
    expect(parsed.length).toBe(2)
    expect(parsed[0].day).toBe('Lunedì')
    expect(parsed[0].startTime).toBe('15:30')
    expect(parsed[0].endTime).toBe('17:00')
    expect(parsed[1].day).toBe('Venerdì')
  })

  it('parses several days sharing one time range and drops text that is not a day', () => {
    const parsed = parseScheduleToSlots('Lun - Mer - Ven 16:30 - 18:00')
    expect(parsed.map((p) => p.day)).toEqual(['Lunedì', 'Mercoledì', 'Venerdì'])
    expect(parsed.every((p) => p.startTime === '16:30' && p.endTime === '18:00')).toBe(true)
    expect(parseScheduleToSlots('da definire')).toEqual([])
    expect(parseScheduleToSlots('Lun 15:00-16:00, Lun 18:00-19:00').map((p) => p.startTime)).toEqual(['15:00', '18:00'])
  })

  it('detects schedule conflicts between groups on same day and overlapping time', () => {
    const currentSlots: ScheduleSlot[] = [
      { id: '1', day: 'Lunedì', startTime: '15:30', endTime: '17:00' },
    ]

    const otherGroups = [
      {
        id: 'group-2',
        name: 'U14 Agonistica',
        scheduleSlots: [
          { id: 's2', day: 'Lunedì', startTime: '16:00', endTime: '17:30' },
        ],
      },
      {
        id: 'group-3',
        name: 'U12 Perfezionamento',
        scheduleSlots: [
          { id: 's3', day: 'Martedì', startTime: '15:30', endTime: '17:00' },
        ],
      },
    ]

    const conflicts = findScheduleConflicts(currentSlots, otherGroups, 'group-1')
    expect(conflicts.length).toBe(1)
    expect(conflicts[0].conflictingGroupName).toBe('U14 Agonistica')
    expect(conflicts[0].conflictingTime).toBe('16:00 - 17:30')
  })

  it('does not flag conflict if times do not overlap', () => {
    const currentSlots: ScheduleSlot[] = [
      { id: '1', day: 'Lunedì', startTime: '15:00', endTime: '16:00' },
    ]

    const otherGroups = [
      {
        id: 'group-2',
        name: 'U14 Agonistica',
        scheduleSlots: [
          { id: 's2', day: 'Lunedì', startTime: '16:00', endTime: '17:30' },
        ],
      },
    ]

    const conflicts = findScheduleConflicts(currentSlots, otherGroups, 'group-1')
    expect(conflicts.length).toBe(0)
  })

  it('returns default color and icon when none specified', () => {
    const groupColor = getGroupColor(undefined, true)
    expect(groupColor.id).toBe('blue')

    const athleteColor = getGroupColor(undefined, false)
    expect(athleteColor.id).toBe('yellow')

    const icon = getGroupIcon(undefined, true)
    expect(icon).toBeDefined()
  })
})
