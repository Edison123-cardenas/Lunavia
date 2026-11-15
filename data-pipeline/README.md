# LUNAVIA · Efemérides para el observador LOLA

Las series incluidas cubren del 14/11/2026 al 14/12/2026 a las 00:00 UTC para Site01 (Connecting Ridge) y Site04 (Shackleton Rim). Cada sitio tiene 4.321 observaciones cada 10 min, incluidos ambos extremos. La interfaz calcula los intervalos con un paso de 60 min.

## Consulta piloto

Desde la raíz del proyecto, con acceso a [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), ejecuta el piloto de Connecting Ridge.

```powershell
node data-pipeline/fetch-horizons.mjs --site site01 --start 2026-11-14 --end 2026-11-15 --output data-pipeline/work/piloto
```

Se guardan 145 observaciones por cuerpo. El directorio piloto conserva las respuestas, los parámetros y la cabecera verificada. Para comprobar Shackleton Rim, usa el mismo comando con `--site site04` y `--output data-pipeline/work/piloto04`.

## Descarga completa y publicación

Genera y verifica los perfiles siguiendo [la guía de terreno](../terrain/README.md). Después ejecuta la descarga y la publicación.

```powershell
node data-pipeline/fetch-horizons.mjs
node data-pipeline/verify-processed.mjs
node data-pipeline/prepare-horizons-assets.mjs
```

- `fetch-horizons.mjs` toma la longitud, la latitud y la altitud del perfil de cada sitio. Convierte la altura sobre la esfera a kilómetros. Verifica la cabecera de cada respuesta y prepara el JSON del Sol y la Tierra emparejado por fecha.
- `verify-processed.mjs` coteja todas las filas con las respuestas guardadas y registra diez filas por sitio. Comprueba también la cabecera del observador en ambas respuestas.
- `prepare-horizons-assets.mjs` exige dos perfiles validados, cobertura común y concordancia entre las series, las respuestas originales y la posición del observador. Junta cada perfil con sus efemérides en `public/data/horizons/`.

La consulta usa el observador `coord@301`, el marco lunar de Tierra media `MOON_ME / DE421` documentado por JPL, longitud este, radio de 1.737.400 m y los blancos Sol (10) y Tierra (399). La altura se obtiene del LDEM local y de la separación de 1 m sobre el suelo. Las cabeceras comprueban `Center geodetic`, `Center pole/equ`, `Center radii` y el blanco. La tolerancia de 0,00001 km en el chequeo cubre el redondeo de la altitud impresa en la cabecera. Las consultas y los archivos procesados registran la altitud completa.

Los modos **Horizonte ideal** y **Relieve LOLA** comparten cada serie. Al cambiar de modo cambia el umbral de visibilidad. Consulta el [manual de Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) y su [API](https://ssd-api.jpl.nasa.gov/doc/horizons.html).

## Verificar el código

```powershell
node --test data-pipeline/horizons-parser.test.mjs data-pipeline/horizons-observer.test.mjs
```
