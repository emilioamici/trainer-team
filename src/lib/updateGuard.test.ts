import { describe, expect, it } from 'vitest'
import { isBusy, OPENING_WINDOW_MS, shouldApplyUpdate } from './updateGuard'

const base = { waiting: true, hidden: false, sinceOpen: 1000, interacted: false, busy: false }

describe('shouldApplyUpdate', () => {
  it('niente versione nuova: non fa nulla', () => {
    expect(shouldApplyUpdate({ ...base, waiting: false, hidden: true })).toBe(false)
  })
  it('all’apertura, prima di qualsiasi tocco: aggiorna', () => {
    expect(shouldApplyUpdate(base)).toBe(true)
  })
  it('dopo un tocco o finita la finestra di apertura: aspetta il background', () => {
    expect(shouldApplyUpdate({ ...base, interacted: true })).toBe(false)
    expect(shouldApplyUpdate({ ...base, sinceOpen: OPENING_WINDOW_MS + 1 })).toBe(false)
    expect(shouldApplyUpdate({ ...base, interacted: true, hidden: true })).toBe(true)
  })
  it('mai con un foglio aperto o una bozza, nemmeno in background', () => {
    expect(shouldApplyUpdate({ ...base, busy: true })).toBe(false)
    expect(shouldApplyUpdate({ ...base, busy: true, hidden: true })).toBe(false)
  })
})

type F = { tagName: string; type?: string; value?: string; readOnly?: boolean; disabled?: boolean; isContentEditable?: boolean }
const doc = ({ dialog = false, fields = [] as F[], active = null as F | null } = {}) => ({
  querySelector: () => (dialog ? {} : null),
  querySelectorAll: () => fields,
  activeElement: active,
})

describe('isBusy', () => {
  it('pagina tranquilla', () => {
    expect(isBusy(doc())).toBe(false)
    expect(isBusy(doc({ fields: [{ tagName: 'INPUT', type: 'text', value: '' }, { tagName: 'INPUT', type: 'checkbox', value: 'on' }] }))).toBe(false)
  })
  it('foglio aperto (role="dialog")', () => {
    expect(isBusy(doc({ dialog: true }))).toBe(true)
  })
  it('testo scritto a metà o cursore in un campo', () => {
    expect(isBusy(doc({ fields: [{ tagName: 'TEXTAREA', value: 'Bene, un po’ stanco' }] }))).toBe(true)
    expect(isBusy(doc({ fields: [{ tagName: 'INPUT', type: 'number', value: '12' }] }))).toBe(true)
    expect(isBusy(doc({ active: { tagName: 'INPUT', type: 'text', value: '' } }))).toBe(true)
    expect(isBusy(doc({ active: { tagName: 'DIV', isContentEditable: true } }))).toBe(true)
  })
  it('campi di sola lettura o disattivati non contano', () => {
    expect(isBusy(doc({ fields: [{ tagName: 'INPUT', type: 'text', value: 'x', readOnly: true }, { tagName: 'TEXTAREA', value: 'y', disabled: true }] }))).toBe(false)
  })
})
