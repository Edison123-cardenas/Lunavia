# Fuentes de datos

## Fuentes que alimentan la aplicación

### JPL Horizons

Las series de [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) incluyen azimut y elevación del Sol y la Tierra en ambos centros de región. La consulta usa el cuerpo 301, salida `OBSERVER` y la cantidad 4 según la [documentación de la API](https://ssd-api.jpl.nasa.gov/doc/horizons.html). Las respuestas originales y sus parámetros se conservan en `data-pipeline/raw/`.

El observador se ubica a 1 m sobre el suelo en ambos sitios. Sus cotas sobre la esfera lunar son aproximadamente 1,938 km (Site01) y 1,733 km (Site04). Cada LDEM usa MOON_ME / DE421. Las nuevas cabeceras de Horizons confirman el marco lunar MEAN_ME, las coordenadas con longitud este y el radio de 1.737,4 km. DE441 aparece como fuente de las efemérides. Los perfiles y las series alineadas se publican juntos.

Salida que espera la interfaz:

```json
{
  "time": "2026-11-14T00:00:00.000Z",
  "sunAzimuth": 120.4,
  "sunElevation": 1.2,
  "earthAzimuth": 204.9,
  "earthElevation": 2.6
}
```

### PGDA 78 High Resolution LOLA Topography

Uso actual: regiones Site01 Connecting Ridge y Site04 Shackleton Rim, sus nombres, límites ROI y enlaces de trazabilidad.

Los LDEM de 5 m/píxel se usaron para preparar los perfiles de Site01 y Site04. La evidencia de las 360 direcciones y de los controles en QGIS está en `terrain/validation/`. Los GeoTIFF se procesan fuera del navegador con el generador en `terrain/`.

### PGDA 90 A New View of the Lunar South Pole

El LDEM regional de 20 m/píxel completa la cobertura del perfil fuera del recorte local. Los perfiles incluidos conservan el marco MOON_ME / DE421 y la proyección estereográfica polar sur.

### PGDA 69 Lunar Polar Illumination

Uso: referencia y comprobación general. Sus mapas son promedios de periodos largos; no sustituyen una serie para una fecha concreta.

### NASA SVS 5027

Uso: comprobación visual del patrón de luz y sombra entre 2025 y 2028. Las imágenes y videos tienen pasos de dos horas. No contienen por sí solos la visibilidad de la Tierra.

### Moon Trek y LROC QuickMap

Uso: inspección manual, selección de capas y comprobación visual de coordenadas. No se deben raspar como si fueran APIs estables.

### NASA 3D Resources

Uso: modelos con atribución para elementos educativos opcionales. El globo lunar actual usa una textura ligera y no necesita un modelo adicional para funcionar.

## Criterio científico del producto

Un cuerpo es visible cuando la elevación de su centro supera el margen elegido. En modo de horizonte ideal, la condición es `elevación > margen`. En el modo Relieve LOLA se aplica `elevación > perfilDelHorizonte(azimut) + margen`.

Los intervalos usan cada muestra como inicio del intervalo siguiente y no cuentan dos veces el extremo final. Los huecos deben representarse como datos ausentes y nunca como elevación cero.

## Datos que deben conservarse

- identificador y coordenadas del sitio;
- marco de referencia y altura del observador;
- fuente, URL, fecha de descarga y versión de API;
- escala temporal, unidades y resolución;
- parámetros exactos de la consulta;
- respuesta original de JPL;
- muestras transformadas y registro de validación.
