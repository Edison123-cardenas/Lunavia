# Validación de LUNAVIA

## Reproducir

```bash
npm test -- --watch=false
node --test data-pipeline/horizons-parser.test.mjs
node data-pipeline/verify-processed.mjs
npm run build
```

- `src/app/core/ephemeris-validation.spec.ts` conserva las 12 pruebas V-001 a V-012. Cubren conteo de intervalos, igualdad con el margen, truncamiento en bordes, series vacías, huecos, fechas repetidas, valores inválidos, cobertura, pasos y sensibilidad al margen.
- `src/app/core/horizons-lunar-data.service.spec.ts` verifica carga, extremos inclusivos, submuestreo de 10 a 60 min y rechazo de periodos y series incompletas. El proveedor aplica el validador a cada serie antes de usarla.
- `src/app/core/terrain-visibility.spec.ts` comprueba la interpolación entre 359° y 0°, el margen y el rechazo de perfiles incompletos.
- `data-pipeline/processed/validation-evidence.json` registra el cotejo con las respuestas guardadas. Se verificaron las 4.321 filas de cada sitio y se documentaron 10 filas por sitio.

## Comprobación de pasos con las series entregadas

Periodo del 14/11/2026 al 14/12/2026 UTC, horizonte ideal y margen 0°. La duración se integra con el valor de la muestra al comienzo de cada intervalo. El último punto cierra el periodo.

| Sitio | Paso | Sol visible | Tierra visible | Mayor tiempo sin ver la Tierra |
|---|---:|---:|---:|---:|
| Connecting Ridge | 60 min | 720 h | 283 h | 342 h |
| Connecting Ridge | 10 min | 720 h | 282,3 h | 342,8 h |
| Shackleton Rim | 60 min | 720 h | 288 h | 339 h |
| Shackleton Rim | 10 min | 720 h | 288,2 h | 339,7 h |

Con márgenes de 2° y 5° se comprobó también que las horas visibles no aumentan. La interfaz usa el paso de 60 min y redondea horas a una décima. Las interrupciones se miden dentro del periodo: pueden quedar truncadas por sus límites.

## Revisión científica pendiente

El cotejo verifica la fidelidad del procesamiento. Para completar la asignación faltan una descarga a 1 min, una comprobación independiente de posiciones y el contraste cualitativo del patrón de iluminación con PGDA 69 y NASA SVS. La [mejora de relieve](../GUIA_RELIEVE_LOLA.md) incorpora el contraste en QGIS, la comprobación de las 360 direcciones y las efemérides consultadas a las alturas de los perfiles.

Los documentos `INTEGRANTE_1_EFEMERIDES.md` y `REGISTRO_PRUEBAS_FUNCIONALES.md` conservan la evidencia de las entregas anteriores. Sus resultados con simulación corresponden a la versión anterior del proveedor.
