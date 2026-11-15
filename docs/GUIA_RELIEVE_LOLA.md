# LUNAVIA · Relieve LOLA

## Inicia la versión entregada

1. Descomprime `LUNAVIA_relieve_LOLA.zip` en una carpeta nueva.
2. Abre en VS Code la carpeta `Lunavia` que contiene `package.json`.
3. Abre una terminal de PowerShell y ejecuta estos comandos con Node.js 24.15 o posterior de la rama 24.

```powershell
npm.cmd ci
npm.cmd start
```

Abre [LUNAVIA en el puerto 4200](http://localhost:4200). La entrega trae las efemérides y los perfiles verificados que usa Angular. Python, QGIS y GDAL se usan al regenerar estos datos.

## Actualiza tu copia anterior por archivos

Toma los archivos completos del ZIP nuevo. Usa como destino la raíz de tu proyecto anterior, la carpeta que también contiene `package.json`. Si trabajas en Git, parte de una copia con tus cambios guardados y crea una rama con `git switch -c mejora/relieve-lola`.

| Carpeta de destino | Archivos que debes copiar del ZIP | Para qué sirven |
|---|---|---|
| Raíz de `Lunavia` | `.gitignore`, `README.md` | Arranque y exclusión de archivos temporales. |
| `src/app/core/` | `lunar-models.ts`, `lunavia-state.service.ts`, `lunar-data.service.ts`, `horizons-lunar-data.service.ts`, `horizons-lunar-data.service.spec.ts` | Define el modo de horizonte, lo comparte entre pantallas y verifica que el perfil y Horizons tengan el mismo observador. |
| `src/app/pages/analizar/` | `analizar.ts`, `analizar.html`, `analizar.css`, `horizon-scene.ts`, `horizon-scene.html`, `horizon-scene.css`, `horizon-projection.ts`, `horizon-projection.spec.ts` | Añade el selector, dibuja el perfil y el margen y usa la misma clasificación en el resumen y el reproductor. |
| `src/app/pages/comparar/` | `comparar.ts`, `comparar.html`, `comparar.css`, `comparison-report.ts`, `comparison-pdf.ts` | Aplica el mismo modo a ambos sitios y lo incluye en el PDF y el JSON. |
| `terrain/` | `crop_regional.py`, `generate.py`, `raster_cells.py`, `verify_profiles.py`, `README.md` | Genera y verifica las 360 direcciones del relieve. |
| `terrain/profiles/` | `site01.json`, `site04.json` | Perfiles verificados para los dos sitios. |
| `terrain/validation/` | Ambos archivos JSON | Evidencia de los azimuts comprobados, controles de QGIS y comparación de alcances. Crea esta carpeta si todavía no existe. |
| `data-pipeline/` | `fetch-horizons.mjs`, `horizons-observer.mjs`, `horizons-observer.test.mjs`, `prepare-horizons-assets.mjs`, `verify-processed.mjs`, `README.md` | Consulta Horizons usando la altitud del perfil, verifica las respuestas y publica los datos listos para la app. |
| `data-pipeline/raw/` y `data-pipeline/processed/` | Todos los archivos de ambas carpetas | Respuestas originales, parámetros, series procesadas y comprobaciones. |
| `public/data/horizons/` | `site01.json`, `site04.json` | Archivos listos para usar. Cada uno incluye la serie de Horizons y el perfil LOLA compatible. |
| `docs/` | `GUIA_RELIEVE_LOLA.md`, `DATA_SOURCES.md`, `INTEGRACION.md`, `EXPORTACION_PDF.md` y `validacion/README.md` | Pasos, fuentes y estado de la integración. |

Copia los archivos de datos de una misma versión como un conjunto. En `Analizar` y `Comparar`, la app verifica sitio, latitud, longitud, marco, radio y altura antes de ofrecer el modo **Relieve LOLA**. La opción utiliza el centro aparente de cada cuerpo y la condición estricta `elevación > ángulo del terreno en ese azimut + margen`.

## Prueba la mejora de principio a fin

1. Abre **Analizar** y elige **Connecting Ridge**. Usa inicio **14/11/2026** y fin **14/12/2026**, con el margen en **0°**.
2. Aplica **Horizonte ideal** y luego **Relieve LOLA** con **Actualizar análisis**. En el segundo modo aparece el perfil celeste del terreno. Con un margen mayor que 0°, el trazo amarillo muestra el umbral sobre ese perfil. Usa el deslizador del reproductor para ver qué cuerpos superan el umbral en cada instante.
3. Con **Relieve LOLA** aplicado, pulsa **Comparar escenarios**. Comprueba que el selector conserve ese modo, que ambas regiones usen el mismo periodo y que las horas de Connecting Ridge coincidan con Analizar.
4. Exporta ambos formatos. En el JSON, `configuration.horizonMode` debe ser `lola`. El PDF muestra **Relieve LOLA** debajo del margen y cita los mapas de los sitios y el DEM regional. Si vuelves a aplicar **Horizonte ideal** y exportas, el JSON usa `ideal` y el PDF muestra el nombre correspondiente.
5. Cambia el fin a **15/12/2026**. La app avisa que falta cobertura y deshabilita la exportación hasta aplicar un periodo incluido.

### Resultados del periodo de prueba a 0°

Periodo del 14/11/2026 al 14/12/2026 UTC y paso de 60 min.

| Sitio | Modelo | Sol visible | Tierra visible | Sol y Tierra visibles a la vez |
|---|---|---:|---:|---:|
| Connecting Ridge | Horizonte ideal | 720 h | 283 h | 283 h |
| Connecting Ridge | Relieve LOLA | 326 h | 195 h | 16 h |
| Shackleton Rim | Horizonte ideal | 720 h | 288 h | 288 h |
| Shackleton Rim | Relieve LOLA | 718 h | 250 h | 248 h |

## Si quieres reproducir los datos desde el inicio

El procedimiento con los comandos de PowerShell, el recorte de los GeoTIFF y la comprobación en QGIS está en [`terrain/README.md`](../terrain/README.md). El procedimiento de descarga del Sol y la Tierra y el orden para publicar está en [`data-pipeline/README.md`](../data-pipeline/README.md).

Las series descargadas tienen paso de 10 min. Las pantallas toman una muestra cada 60 min para estimar las horas. El paisaje de fondo es ilustrativo y el perfil representa alturas angulares extraídas de LOLA dentro del alcance documentado.

## Pruebas automáticas

```powershell
npm.cmd run build
npm.cmd test -- --watch=false
node --test data-pipeline/horizons-parser.test.mjs data-pipeline/horizons-observer.test.mjs
node data-pipeline/verify-processed.mjs
```
