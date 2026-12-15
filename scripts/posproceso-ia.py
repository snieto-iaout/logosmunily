"""Posproceso de las imágenes generadas con nan (tmp/ia/) hacia generados-ia/<AAAA-MM>/.

- Íconos e ilustraciones: quita el fondo con rembg, recorta al contenido con margen y
  exporta PNG transparente (íconos 512 x 512, ilustraciones 1024 x 1024) + WebP.
- Fondos: 1920 x 1080 (recorte centrado), PNG + WebP, sin quitar nada.
Toma el último intento de cada nombre (nombre-N.png con N más alto) salvo los
descartados en scripts/ia-descartes.json.

Uso:  uv run --python 3.12 --with "rembg[cpu]" --with pillow python scripts/posproceso-ia.py 2026-12
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image
from rembg import new_session, remove

MES = sys.argv[1] if len(sys.argv) > 1 else "2026-12"
RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / "tmp" / "ia"
DESTINO = RAIZ / "generados-ia" / MES
descartes_ruta = RAIZ / "scripts" / "ia-descartes.json"
DESCARTES = set(json.loads(descartes_ruta.read_text(encoding="utf8"))) if descartes_ruta.exists() else set()
sesion = new_session("isnet-general-use")


def elegidos(carpeta):
    mejores = {}
    for f in sorted((ORIGEN / carpeta).glob("*.png")):
        m = re.match(r"(.+)-(\d+)$", f.stem)
        if not m or f.stem in DESCARTES:
            continue
        nombre, n = m.group(1), int(m.group(2))
        if nombre not in mejores or n > mejores[nombre][0]:
            mejores[nombre] = (n, f)
    return {k: v[1] for k, v in sorted(mejores.items())}


def recortar(img, lado, margen=0.08):
    alfa = img.getchannel("A").point(lambda a: 255 if a > 12 else 0)
    caja = alfa.getbbox()
    if caja:
        img = img.crop(caja)
    w, h = img.size
    util = int(lado * (1 - 2 * margen))
    escala = util / max(w, h)
    img = img.resize((max(1, round(w * escala)), max(1, round(h * escala))), Image.LANCZOS)
    lienzo = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    lienzo.paste(img, ((lado - img.width) // 2, (lado - img.height) // 2), img)
    return lienzo


def guardar(img, base):
    base.parent.mkdir(parents=True, exist_ok=True)
    img.save(base.with_suffix(".png"), optimize=True)
    img.save(base.with_suffix(".webp"), quality=90, method=6)


def rellenar_huecos(original, img):
    """rembg a veces vacía zonas claras del objeto (la cara del asistente IA, la puerta del
    repartidor). Por eso se combina con una clave de color: el fondo es la zona blanca o gris
    clara (poco saturada) unida al borde de la imagen. Todo lo que NO es esa zona queda opaco;
    dentro de ella manda la máscara de rembg (partes blancas del objeto, sombras fuera)."""
    import numpy as np
    from scipy.ndimage import binary_dilation, label

    rgb = np.asarray(original.convert("RGB")).astype(int)
    lum = rgb.mean(axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    claro = (sat < 22) & (lum > 140)
    etiquetas, _ = label(claro)
    borde = np.unique(np.concatenate([etiquetas[0], etiquetas[-1], etiquetas[:, 0], etiquetas[:, -1]]))
    fondo = np.isin(etiquetas, borde[borde > 0])
    fondo = fondo & ~binary_dilation(~fondo, iterations=1) | (fondo & (lum > 245))
    a = np.asarray(img.getchannel("A")).astype(int)
    a = np.where(fondo, a, 255)
    datos = np.dstack([rgb, a]).astype("uint8")
    return Image.fromarray(datos, "RGBA")


salida = []
for carpeta, sub, lado in (("iconos", "iconos-3d", 512), ("ilustraciones", "ilustraciones", 1024)):
    for nombre, f in elegidos(carpeta).items():
        original = Image.open(f).convert("RGBA")
        img = remove(original, session=sesion, post_process_mask=True)
        img = rellenar_huecos(original, img)
        img = recortar(img, lado)
        destino = DESTINO / sub / nombre
        guardar(img, destino)
        meta = json.loads(f.with_suffix(".json").read_text(encoding="utf8"))
        salida.append({"archivo": f"{sub}/{nombre}", "crudo": f.name, **meta})
        print("ok", destino)

for nombre, f in elegidos("fondos").items():
    img = Image.open(f).convert("RGB")
    w, h = img.size
    escala = max(1920 / w, 1080 / h)
    img = img.resize((round(w * escala), round(h * escala)), Image.LANCZOS)
    x, y = (img.width - 1920) // 2, (img.height - 1080) // 2
    img = img.crop((x, y, x + 1920, y + 1080))
    guardar(img, DESTINO / "fondos" / nombre)
    meta = json.loads(f.with_suffix(".json").read_text(encoding="utf8"))
    salida.append({"archivo": f"fondos/{nombre}", "crudo": f.name, **meta})
    print("ok", DESTINO / "fondos" / nombre)

(RAIZ / "tmp" / "ia" / "posproceso.json").write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding="utf8")
