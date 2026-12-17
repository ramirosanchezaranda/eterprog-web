"""Extrae los artículos del «System Design 2025 Archive» de ByteByteGo a lib/biblioteca/articulos.json.

Uso (en la PC, con el PDF fuera del repo):
    python3 -I scripts/extraer-bytebytego.py /ruta/al/Archive_System_Design_2025.pdf

El PDF no se sube al repo. El JSON queda en lib/ para que solo lo sirva /api/biblioteca, con contraseña.
Cada artículo va desde su página del índice hasta la anterior al siguiente; los artículos cortos que no
figuran en el índice quedan dentro del anterior. Las páginas son las impresas (la N impresa es la N-1 del PDF).
"""
import json, re, sys
from pathlib import Path
import pypdf

SALIDA = Path(__file__).resolve().parent.parent / 'lib' / 'biblioteca' / 'articulos.json'
PAGINAS_INDICE = 7  # el índice ocupa las primeras 7 páginas del PDF


def limpiar(texto):
    # pypdf corta cada palabra en una línea: se juntan los espacios y se sacan los separadores de página
    return re.sub(r'\s+', ' ', texto or '').strip()


def main(ruta_pdf):
    pdf = pypdf.PdfReader(ruta_pdf)
    paginas = [limpiar(p.extract_text()) for p in pdf.pages]
    indice = ' '.join(paginas[:PAGINAS_INDICE])
    entradas = [(t.strip(), int(n)) for t, n in re.findall(r'(.+?)\s*\.{5,}\s*(\d+)', indice)]
    articulos = []
    for i, (titulo, inicio) in enumerate(entradas):
        fin = entradas[i + 1][1] - 1 if i + 1 < len(entradas) else len(paginas)
        texto = ' '.join(paginas[inicio - 1:fin]).strip()
        articulos.append({
            'id': f'SD.{i + 1:03d}',
            'titulo': titulo,
            'paginas': [inicio, fin],
            'texto': texto,
            # menos de 100 letras: el artículo es un diagrama; el lector manda a la página del PDF
            'soloDiagrama': len(texto) < 100,
        })
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_text(json.dumps(articulos, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{len(articulos)} artículos → {SALIDA}')


if __name__ == '__main__':
    main(sys.argv[1])
