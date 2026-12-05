"""Bordi puliti per le mascotte ritagliate da uno sfondo bianco.
I pixel sul bordo sono contorno nero mescolato al bianco dello sfondo: se restano opachi si vede un alone chiaro «a puntini» sugli sfondi scuri.
Qui li si tratta come contorno scuro semitrasparente (alpha dal grigio), come se il bianco non ci fosse mai stato."""
import numpy as np
from scipy import ndimage as ndi

OUTLINE = (28, 28, 32)

def alpha_rgba(rgb, bg, band=2):
    """rgb: HxWx3 uint8; bg: HxWx bool (True = sfondo da togliere). Ritorna HxWx4 uint8."""
    rgb = rgb.astype(float)
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    near = ndi.binary_dilation(bg, structure=np.ones((3, 3)), iterations=band) & ~bg
    alpha = np.where(bg, 0.0, 1.0)
    a_edge = np.clip((255 - lum) / (255 - 35), 0, 1)
    alpha = np.where(near, np.minimum(1.0, a_edge * 1.15), alpha)
    soft = ndi.gaussian_filter(alpha, 0.8)  # il contorno JPEG è «a puntini»: lo si ammorbidisce
    edge = ndi.binary_dilation(near | bg, structure=np.ones((3, 3)), iterations=1) & ~ndi.binary_erosion(~bg, structure=np.ones((3, 3)), iterations=band + 1)
    alpha = np.where(edge, np.minimum(1.0, soft * 1.1), alpha)
    out = rgb.copy()
    dark = near & (lum > 90)  # contorno schiarito dal bianco: torna scuro
    out[dark] = OUTLINE
    # mezzo pixel di ammorbidimento solo sul bordo esterno
    return np.dstack([out, alpha * 255]).clip(0, 255).astype(np.uint8)

def defringe(rgba, band=2):
    """Per immagini già ritagliate (senza l'originale): toglie l'alone chiaro sul bordo."""
    rgba = rgba.copy()
    a = rgba[..., 3].astype(float) / 255
    rgb = rgba[..., :3].astype(float)
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    clear = a < 0.15
    near = ndi.binary_dilation(clear, structure=np.ones((3, 3)), iterations=band) & ~clear
    light = near & (lum > 110)
    a_new = np.where(light, np.minimum(a, np.clip((255 - lum) / (255 - 35), 0, 1) * 1.15), a)
    rgb[light] = OUTLINE
    return np.dstack([rgb, a_new * 255]).clip(0, 255).astype(np.uint8)
