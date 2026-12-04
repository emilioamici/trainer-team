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
