import { describe, expect, it } from 'vitest'
import { getGroupColor, getGroupIcon } from './branding'

describe('branding', () => {
  it('returns default color and icon when none specified', () => {
    const groupColor = getGroupColor(undefined, true)
    expect(groupColor.id).toBe('blue')

    const athleteColor = getGroupColor(undefined, false)
    expect(athleteColor.id).toBe('yellow')

    const icon = getGroupIcon(undefined, true)
    expect(icon).toBeDefined()
  })
})
