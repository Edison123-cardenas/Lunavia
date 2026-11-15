# LUNAVIA · Perfiles de relieve LOLA

El generador calcula el mayor ángulo de elevación del terreno en cada azimut entero de 0° a 359°. Los rumbos avanzan desde el norte local en sentido horario. Usa geodésicas lunares, interpola las cotas de los DEM y toma en cuenta la curvatura de la Luna. El observador se sitúa a 1 m sobre el suelo. Ambos mapas usan proyección estereográfica polar sur, marco MOON_ME / DE421 y radio de referencia de 1.737.400 m.

Los JSON incluidos en `profiles/` ya están verificados. La app recibe una copia de cada uno junto con sus efemérides en `public/data/horizons/`. Los archivos en `validation/` guardan los resultados de QGIS, el contraste numérico de las 360 direcciones y las diferencias al ampliar el radio de búsqueda.

Se compararon radios de 20, 60, 90, 120 y 180 km. Entre 120 y 180 km el mayor cambio en Connecting Ridge fue inferior a 0,000001°. En Shackleton Rim fue de 0,2051°. Todos los máximos de las 360 direcciones de cada perfil quedaron dentro del radio de 180 km. Los controles en QGIS incluyen los cuatro puntos cardinales y el máximo a 76° en Connecting Ridge y a 162° en Shackleton Rim.

## 1. Prepara los mapas

Usa Python 3.12 con NumPy, Rasterio y PyProj para generar los perfiles. Para verificarlos usa el entorno Python de QGIS con GDAL, NumPy y PyProj. El recorte usa `gdal_translate` y `gdalbuildvrt`, disponibles en el entorno que instala QGIS con GDAL.

Desde la raíz del proyecto, crea las carpetas de trabajo y descarga los DEM de cada sitio. Ambas descargas pesan aproximadamente 41 MB cada una.

```powershell
New-Item -ItemType Directory -Force terrain/work/rasters, terrain/work/profiles | Out-Null
curl.exe --fail --location "https://pgda.gsfc.nasa.gov/data/LOLA_5mpp/Site01/Site01_final_adj_5mpp_surf.tif" -o "terrain/work/rasters/Site01_final_adj_5mpp_surf.tif"
curl.exe --fail --location "https://pgda.gsfc.nasa.gov/data/LOLA_5mpp/Site04/Site04_final_adj_5mpp_surf.tif" -o "terrain/work/rasters/Site04_final_adj_5mpp_surf.tif"
```

En una terminal con GDAL, ejecuta el script que prepara el mapa regional. Usa las ventanas de 20 m/píxel necesarias para un radio de 180 km alrededor de ambos sitios. Si una descarga falla, la próxima ejecución reutiliza las ventanas que ya completaste.

```powershell
py -3.12 terrain/crop_regional.py
```

El script crea el mosaico `terrain/work/rasters/LDEM_80S_20MPP_ADJ_180km.vrt` y guarda los GeoTIFF que lo componen en `terrain/work/rasters/regional_tiles/`. Conserva el mosaico y sus archivos juntos al volver a generar los perfiles.

Consulta el [producto PGDA 78 de 5 m/píxel](https://pgda.gsfc.nasa.gov/products/78) y el [producto regional PGDA 90 de 20 m/píxel](https://pgda.gsfc.nasa.gov/products/90).

## 2. Genera los perfiles y compara alcances

Ejecuta estos comandos en PowerShell desde la raíz.

```powershell
py -3.12 -m venv .venv
$Python = ".\.venv\Scripts\python.exe"
& $Python -m pip install numpy rasterio pyproj
foreach ($Id in "01", "04") {
  foreach ($Alcance in 20000, 60000, 90000, 120000, 180000) {
    & $Python terrain/generate.py "site$Id" --dem "terrain/work/rasters/Site${Id}_final_adj_5mpp_surf.tif" --dem "terrain/work/rasters/LDEM_80S_20MPP_ADJ_180km.vrt" --height-m 1 --reach-m $Alcance --step-m 2.5 --output "terrain/work/profiles/site${Id}-$Alcance.json"
    if ($LASTEXITCODE -ne 0) { throw "Falló la generación del perfil site$Id a $Alcance m." }
  }
}
```

El generador lee bloques del mapa para limitar el uso de memoria. El paso de 2,5 m separa las muestras a lo largo de cada rumbo. Los DEM conservan sus resoluciones de 5 y 20 m/píxel. El mapa local tiene prioridad y el regional completa el terreno más allá.

## 3. Verifica con QGIS

Abre QGIS y su consola Python con **Complementos → Consola de Python**. En el siguiente bloque, cambia `C:/proyectos/Lunavia` por la ruta donde está tu `package.json`. Pega el bloque completo. Este proceso utiliza el proveedor ráster de QGIS para revisar la cota del observador y los puntos de horizonte en los cuatro rumbos cardinales y el rumbo de máxima elevación. También comprueba el ángulo máximo de las 360 direcciones con `PyProj` y una proyección de vectores sobre los ejes locales este, norte y vertical.

```python
exec(r"""
from pathlib import Path
import runpy
import sys

root = Path("C:/proyectos/Lunavia")
work = root / "terrain/work"
rasters = work / "rasters"
profiles = work / "profiles"
script = root / "terrain/verify_profiles.py"
previous = sys.argv
sys.path.insert(0, str(script.parent))
try:
    for number in ("01", "04"):
        site = f"site{number}"
        sys.argv = [
            str(script),
            "--profile", str(profiles / f"{site}-180000.json"),
            "--dem", str(rasters / f"Site{number}_final_adj_5mpp_surf.tif"),
            "--dem", str(rasters / "LDEM_80S_20MPP_ADJ_180km.vrt"),
            "--output", str(work / "verified" / f"{site}.json"),
            "--evidence", str(work / "validation" / f"{site}.json"),
        ]
        for radius in (20000, 60000, 90000, 120000):
            sys.argv += ["--compare", str(profiles / f"{site}-{radius}.json")]
        runpy.run_path(str(script), run_name="__main__")
finally:
    sys.argv = previous
    sys.path.pop(0)
""")
```

El verificador guarda azimut, distancia, coordenadas en el DEM, elevación y archivo de origen de cada punto de control. `maxNumericalDifferenceDeg` mide la diferencia entre algoritmos sobre el mismo DEM. La resolución y la incertidumbre de los mapas se describen en sus fuentes.

Cuando pasen las dos verificaciones, copia los resultados a sus carpetas definitivas.

```powershell
New-Item -ItemType Directory -Force terrain/validation | Out-Null
Copy-Item terrain/work/verified/site01.json, terrain/work/verified/site04.json terrain/profiles/
Copy-Item terrain/work/validation/site01.json, terrain/work/validation/site04.json terrain/validation/
```

## 4. Descarga las efemérides con ese observador

Sigue [la guía de Horizons](../data-pipeline/README.md). El pipeline lee la altitud exacta de cada perfil, comprueba lo que devuelve Horizons y publica cada pareja de datos. Comprueba el resultado en [la guía de integración](../docs/GUIA_RELIEVE_LOLA.md).
