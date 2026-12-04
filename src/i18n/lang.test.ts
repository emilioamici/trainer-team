import { describe, expect, it } from 'vitest'
import { deviceLang, getLangPref, isLangChosen, setLangPref } from './index'

describe('scelta della lingua all’avvio', () => {
  it('alla prima apertura la lingua non è ancora stata scelta', () => {
    expect(isLangChosen()).toBe(false)
  })
  it('la lingua del dispositivo: italiano, altrimenti inglese', () => {
    expect(deviceLang('it-IT')).toBe('it'); expect(deviceLang('IT')).toBe('it')
    for (const l of ['en-GB', 'en-US', 'fr-FR', 'de', '']) expect(deviceLang(l)).toBe('en')
  })
  it('scegliere una lingua la imposta e risulta scelta', () => {
    setLangPref('en')
    expect(getLangPref()).toBe('en'); expect(isLangChosen()).toBe(true)
  })
  it('anche «Auto» scelto da Impostazioni conta come scelta: la schermata non ricompare', () => {
    setLangPref('auto')
    expect(getLangPref()).toBe('auto'); expect(isLangChosen()).toBe(true)
  })
})
