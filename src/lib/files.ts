import { detectPlatform } from './walkthrough'

/** Scarica un file generato nel browser. */
export const downloadBlob = (name: string, blob: Blob) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
/** Su telefono/tablet apre il foglio di condivisione (Stampa, Salva su File…), dove il download di un blob è inaffidabile; altrove scarica. */
export const savePdf = (name: string, blob: Blob): Promise<void> => saveFile(name, blob, 'application/pdf')
export const saveFile = async (name: string, blob: Blob, type: string): Promise<void> => {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (detectPlatform() !== 'other') {
    try {
      const file = new File([blob], name, { type })
      if (nav.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return }
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return // l'utente ha chiuso il foglio di condivisione
    }
  }
  downloadBlob(name, blob)
}
export const downloadJSON = (name: string, data: unknown) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export const readFileText = (f: File) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(f)
})
export const parseNum = (s: string): number | undefined => {
  const n = parseFloat(s.trim().replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}
export const copyText = async (s: string) => {
  try { await navigator.clipboard.writeText(s); return true } catch { return false }
}
