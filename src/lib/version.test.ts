import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CHANGELOG } from './changelog'
import { compareVersions, entriesSince } from './version'

const pkg = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8')) as { version: string }
const lock = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package-lock.json'), 'utf8')) as { version: string; packages: Record<string, { version?: string }> }

describe('versione', () => {
  it('formato 1.0.<numero PR> o 2.0.<numero PR>', () => { expect(pkg.version).toMatch(/^(?:1\.0\.[1-9]\d*|2\.0\.(?:0|[1-9]\d*))$/) })
  it('package.json, package-lock e primo changelog coincidono', () => {
    expect(lock.version).toBe(pkg.version)
    expect(lock.packages[''].version).toBe(pkg.version)
    expect(CHANGELOG[0].version).toBe(pkg.version)
  })
  it('changelog in ordine decrescente, senza doppioni, con testi in italiano e inglese', () => {
    for (let i = 1; i < CHANGELOG.length; i++) expect(compareVersions(CHANGELOG[i - 1].version, CHANGELOG[i].version)).toBeGreaterThan(0)
    for (const e of CHANGELOG) { expect(e.items.length).toBeGreaterThan(0); for (const x of [e.title, ...e.items]) { expect(x.it).not.toBe(''); expect(x.en).not.toBe('') } }
  })
})

describe('confronto versioni', () => {
  it('ordina numericamente', () => {
    expect(compareVersions('1.0.10', '1.0.9')).toBeGreaterThan(0)
    expect(compareVersions('1.0.2', '1.0.2')).toBe(0)
    expect(compareVersions('1.0', '1.0.1')).toBeLessThan(0)
  })
  const log = ['1.0.4', '1.0.3', '1.0.2'].map((version) => ({ version, date: '2026-01-01', title: { it: 'a', en: 'a' }, items: [{ it: 'a', en: 'a' }] }))
  it('mostra solo le voci nuove, la più recente per prima', () => {
    expect(entriesSince('1.0.2', '1.0.4', log).map((e) => e.version)).toEqual(['1.0.4', '1.0.3'])
    expect(entriesSince('1.0.4', '1.0.4', log)).toEqual([])
  })
  it('non mostra voci oltre la versione corrente né alla prima apertura', () => {
    expect(entriesSince('1.0.2', '1.0.3', log).map((e) => e.version)).toEqual(['1.0.3'])
    expect(entriesSince(null, '1.0.4', log)).toEqual([])
  })
})
