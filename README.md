# LUNAVIA

Aplicación Angular y Three.js para explorar regiones del polo sur lunar, analizar la visibilidad geométrica del Sol y la Tierra y comparar escenarios bajo distintos márgenes sobre el horizonte.

## Estado actual

El recorrido funcional incluye:

- escena 3D Sol–Tierra–Luna con órbitas aceleradas, rotación propia, cámara, pausa, zoom y transición lunar;
- corona solar volumétrica con plasma 3D deformable y bloom selectivo;
- selector 3D de dos regiones documentadas por NASA GSFC PGDA/LOLA, con giro, zoom e imágenes de contexto diferentes;
- configuración de sitio, periodo y margen angular;
- reproducción temporal de la posición del Sol y la Tierra;
- cálculo de tiempo visible, mayor interrupción y ventana conjunta;
- comparación de regiones con cinco prioridades posibles;
- explicación determinista y exportación JSON;
- diseño adaptable a escritorio y dispositivos pequeños.

## Importante sobre los datos

Las coordenadas de `Connecting Ridge` y `Shackleton Rim` se obtuvieron del centro aproximado de los límites de los shapefiles ROI publicados en el producto PGDA 78. No representan puntos certificados de aterrizaje.

La aplicación incluye un `LunarDataService` offline para que todas las interacciones y métricas puedan ejecutarse sin conexión. Sus series son un **modelo geométrico exploratorio** y la interfaz lo identifica expresamente. No deben presentarse como resultados de JPL Horizons ni como predicciones operacionales.

El contrato `EphemerisSample` permite que el integrante responsable de datos sustituya más adelante el proveedor local sin rediseñar las pantallas. Esa integración no forma parte de la demo visual actual.

Consulta `docs/DATA_SOURCES.md` y `docs/TEAM_HANDOFF.md` antes de integrar datos científicos.

## Corrección visual del Sol

La corona se integra en un volumen esférico y los bucles de plasma cambian de forma. La guía de instalación y la explicación del cambio están en `docs/CORRECCION_SOL_3D.md`.

## Pantalla de selección 3D

La corrección del globo, los controles, el encuadre y las imágenes regionales está documentada en `docs/CORRECCION_SITIOS_3D.md`, junto con los créditos de los recursos.

## Ejecutar

La escena de análisis de horizonte incorpora un paisaje lunar ilustrativo, astros con textura y guías dinámicas del margen. Consulta `docs/CORRECCION_HORIZONTE.md` para ver los cambios y la procedencia del recurso visual.

Los siete ajustes de lectura y distribución de esta pantalla están documentados en `docs/MEJORAS_DISENO_ANALISIS.md`: título compacto, margen graduado, indicadores jerarquizados, nombres claros, contador por días, rótulo unificado de 0° y textos más legibles.

La pantalla Comparar incorpora filas A/B alineadas, diferencias en horas, colores consistentes, una conclusión numérica según la prioridad y exportación identificada como JSON. Consulta `docs/MEJORAS_COMPARACION.md`.

También permite descargar un informe PDF de dos páginas con la identidad de LUNAVIA, tipografía incrustada y gráficos de comparación. Antes de ejecutar esta versión, instala las nuevas dependencias con `npm ci`. La guía está en `docs/EXPORTACION_PDF.md`.

Requiere Node 24.15 o posterior, Node 22.22.3 o posterior, o Node 26.

```bash
npm ci
npm start
```

Abrir `http://localhost:4200`.

## Verificar

```bash
npm run build
npm test -- --watch=false
```

Las pruebas verifican que los intervalos no cuenten dos veces el extremo final y que aumentar el margen nunca incremente la visibilidad.

## Estructura principal

```text
src/app/core/                 modelos, sitios, estado, proveedor y métricas
src/app/pages/explorar/       escena 3D inicial
src/app/pages/sitios/         selección de región PGDA
src/app/pages/analizar/       horizonte, controles, reproducción y resumen
src/app/pages/comparar/       comparación, explicación y exportación
src/app/shared/               cabecera y navegación compartidas
```

## Fuentes principales

- JPL Horizons: https://ssd.jpl.nasa.gov/horizons/
- JPL API y política: https://ssd-api.jpl.nasa.gov/doc/
- PGDA topografía de sitios: https://pgda.gsfc.nasa.gov/products/78
- PGDA polo sur LOLA: https://pgda.gsfc.nasa.gov/products/90
- PGDA iluminación polar: https://pgda.gsfc.nasa.gov/products/69
- NASA SVS iluminación 2025–2028: https://svs.gsfc.nasa.gov/5027

La vista general 3D y el paisaje de horizonte son ilustrativos. Los tamaños, distancias y efectos visuales no intervienen en las métricas.
