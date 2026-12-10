let cached: Promise<string | undefined> | null = null

/** Il logo dell'app come data URL (per metterlo nei PDF). Facoltativo: se non si carica, il PDF si crea lo stesso. */
export const loadLogoDataUrl = (): Promise<string | undefined> => {
  cached ??= (async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}brand/logo-mark.png`)
      if (!r.ok) return undefined
      const b = await r.blob()
      return await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b) })
    } catch { return undefined }
  })()
  return cached
}

let mascotCache: Promise<string | undefined> | null = null
/** La mascotte del coach a mezzobusto (con la felpa) come PNG (data URL) per il PDF: jsPDF non legge il WebP, quindi passa da un canvas. Facoltativa. */
export const loadCoachMascotDataUrl = (): Promise<string | undefined> => {
  mascotCache ??= (async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}brand/mascot-coach-bust.webp`)
      if (!r.ok) return undefined
      const bmp = await createImageBitmap(await r.blob())
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height
      c.getContext('2d')?.drawImage(bmp, 0, 0)
      return c.toDataURL('image/png')
    } catch { return undefined }
  })()
  return mascotCache
}
