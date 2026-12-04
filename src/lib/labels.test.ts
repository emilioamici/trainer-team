import { beforeAll, describe, expect, it } from 'vitest'
import { setLangPref } from '../i18n'
import { focusText } from './labels'

describe('obiettivo dell’atleta', () => {
  beforeAll(() => setLangPref('it'))
  it('il vecchio testo inglese salvato nei dati si mostra tradotto', () => {
    expect(focusText('Individual Athlete')).toBe('Atleta individuale')
    expect(focusText('  Individual Athlete ')).toBe('Atleta individuale')
  })
  it('qualsiasi altro testo resta com’è', () => {
    expect(focusText('Agonistica U16')).toBe('Agonistica U16')
    expect(focusText('')).toBe('')
    expect(focusText('Individual Athlete ATP')).toBe('Individual Athlete ATP')
  })
})
