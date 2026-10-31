# Fuentes de datos y ruta de integración

## Fuentes que alimentan la aplicación

### JPL Horizons

Uso previsto: azimut y elevación del Sol y la Tierra para un observador definido en la superficie lunar.

La consulta futura debe utilizar un observador por coordenadas sobre el cuerpo 301, salida `OBSERVER` y la cantidad de azimut/elevación. Esta implementación corresponde al integrante responsable de datos y no forma parte del demo visual actual.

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

Uso pendiente: leer el LDEM y calcular perfiles de horizonte por azimut. Los GeoTIFF son grandes; deben recortarse alrededor de cada observador durante la preparación, no descargarse en el navegador.

### PGDA 90 A New View of the Lunar South Pole

Uso pendiente: mapa base, elevación, pendiente, incertidumbre y regiones en sombra permanente. Los productos están en proyección estereográfica polar sur y marco MOON_ME asociado a DE421.

### PGDA 69 Lunar Polar Illumination

Uso: referencia y comprobación general. Sus mapas son promedios de periodos largos; no sustituyen una serie para una fecha concreta.

### NASA SVS 5027

Uso: comprobación visual del patrón de luz y sombra entre 2025 y 2028. Las imágenes y videos tienen pasos de dos horas. No contienen por sí solos la visibilidad de la Tierra.

### Moon Trek y LROC QuickMap

Uso: inspección manual, selección de capas y comprobación visual de coordenadas. No se deben raspar como si fueran APIs estables.

### NASA 3D Resources

Uso: modelos con atribución para elementos educativos opcionales. El globo lunar actual usa una textura ligera y no necesita un modelo adicional para funcionar.

## Criterio científico del producto

Un cuerpo es visible cuando la elevación de su centro supera el margen elegido. En modo de horizonte ideal, la condición es `elevación > margen`. En modo de terreno validado será `elevación > perfilDelHorizonte(azimut) + margen`.

Los intervalos usan cada muestra como inicio del intervalo siguiente y no cuentan dos veces el extremo final. Los huecos deben representarse como datos ausentes y nunca como elevación cero.

## Datos que deben conservarse

- identificador y coordenadas del sitio;
- marco de referencia y altura del observador;
- fuente, URL, fecha de descarga y versión de API;
- escala temporal, unidades y resolución;
- parámetros exactos de la consulta;
- respuesta original de JPL;
- muestras transformadas y registro de validación.
