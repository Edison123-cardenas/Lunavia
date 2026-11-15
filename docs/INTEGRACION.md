# Integración de LUNAVIA

La base es el proyecto de `Lunavia (3).zip`, que contiene las mejoras visuales posteriores a `LUNAVIA(3).zip`. De su archivo interno `Lunavia-Hackaton-LOLA.zip` se integraron los cambios funcionales. El proyecto resultante conserva la escena 3D, el selector de sitios, el diseño del horizonte y el informe PDF de LUNAVIA.

## Estado frente a la asignación

| Tarea | Integrado | Pendiente |
|---|---|---|
| 1. Datos de JPL Horizons | Pipeline, respuestas originales y 4.321 muestras por sitio a 10 min. Analizar y Comparar leen los JSON incluidos y calculan con un paso de 60 min. El PDF y JSON identifican el origen. | Ampliar el periodo cuando haga falta. La cobertura incluida va del 14/11/2026 al 14/12/2026 a las 00:00 UTC. |
| 2. Horizonte del terreno LOLA | Perfiles reproducidos y verificados en 360 direcciones por sitio. Se comprobó la cota de ambos observadores y cinco rumbos por sitio en QGIS. Los dos modos comparten las efemérides alineadas y la exportación registra el modo aplicado. | Consulta la evidencia y el alcance de esta mejora en la [guía de relieve LOLA](GUIA_RELIEVE_LOLA.md). |
| 3. Validación y cobertura | Pruebas de intervalos, bordes, huecos, margen y paso. Verificación de todas las filas contra las respuestas originales. Comparación de los pasos de 60 y 10 min con los datos entregados. | Obtener una serie de Horizons a 1 min para contrastar ese paso y completar el contraste científico con PGDA/SVS. La prueba de 1 min actual usa una serie sintética. |
| 4. Accesibilidad, traducción y entrega | Se conservan los controles por teclado del globo, los diseños adaptables y el PDF con fuentes. El documento HTML declara español y la app muestra errores de cobertura accesibles. | Completar inglés en Sitios, Analizar y Comparar y cerrar la revisión de teclado, contraste, movimiento reducido y créditos de la entrega. |

## Cómo probar

```bash
npm ci
npm start
```

En otra terminal, desde la misma carpeta, ejecuta las comprobaciones.

```bash
npm run build
npm test -- --watch=false
node --test data-pipeline/horizons-parser.test.mjs data-pipeline/horizons-observer.test.mjs
node data-pipeline/verify-processed.mjs
```

Abre [LUNAVIA local](http://localhost:4200). En Comparar usa Connecting Ridge y Shackleton Rim con el periodo incluido y margen de 0°. A 60 min deben aparecer 720 h de Sol en ambos sitios y 283 h y 288 h de Tierra respectivamente. El PDF y el JSON deben reflejar esas cifras. Si aplicas como fin el 15/12/2026, la comparación indica falta de cobertura y deshabilita la exportación.

El paisaje de Analizar ilustra el horizonte. El perfil LOLA visible corresponde al modelo elegido. Los cálculos usan elevaciones de los centros aparentes y cubren únicamente el periodo elegido. Los tramos de ocultación pueden continuar antes o después de ese periodo.

## Qué copiar al repositorio

Descomprime la entrega y copia el contenido de `Lunavia/` a la raíz de una rama nueva del repositorio. Si el archivo `Lunavia-Hackaton-LOLA.zip` sigue en la rama, retíralo en el mismo cambio. Revisa `git status` y agrega los archivos fuente, perfiles, datos y documentación. La entrega omite metadatos de Git, entornos locales, dependencias instaladas y archivos comprimidos internos.
