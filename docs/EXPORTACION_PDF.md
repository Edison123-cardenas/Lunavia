# Exportación de resultados en PDF

En la [versión integrada](INTEGRACION.md), el informe usa las métricas de las efemérides descargadas de Horizons, indica el modo aplicado e incluye los enlaces a sus fuentes.

Se añade a **Comparar** el botón **Exportar resultados (.pdf)**. La descarga JSON existente se conserva como segunda opción.

## Diseño del informe

El PDF se genera directamente en el navegador, en formato A4 vertical y con dos páginas:

1. **Resumen del análisis:** emblema lunar y nombre de LUNAVIA en vectores, cabecera con paisaje lunar ilustrativo, periodo UTC, margen, duración, conclusión según la prioridad y tarjetas de las dos regiones.
2. **Comparación en cifras:** cinco indicadores, barras A/B con la misma escala dentro de cada indicador, valores en horas, diferencias y resaltado de la prioridad seleccionada. Incluye el alcance de la simulación y la referencia PGDA.

El fondo es azul oscuro, con tarjetas azul marino y acentos amarillos, celestes y violetas. Los textos, el logo y los gráficos son vectoriales y seleccionables. La fotografía de cabecera se optimiza para que el archivo sea ligero.

La fuente Inter de la aplicación se incorpora al documento mediante dos instancias estáticas, con los nombres internos Lunavia Report Regular y SemiBold. Su licencia OFL se conserva en `public/fonts/Inter-OFL.txt`. Esto evita depender de las fuentes instaladas en el equipo que abre el PDF.

## Coherencia de los resultados

- PDF y JSON usan el mismo estado calculado.
- Si se editan fechas, margen o modo de horizonte sin pulsar **Actualizar comparación**, la exportación conserva los datos del último cálculo, tal como indica el aviso de cambios pendientes de la pantalla.
- El informe captura los datos al pulsar el botón. Cambiar después un filtro, prioridad o región no altera una descarga que ya se está preparando.
- Se contemplan ventajas de A o B, empates y valores de visibilidad de cero horas. Los periodos sin datos desactivan ambos botones.
- Mientras se genera el informe se muestra **Preparando PDF...** y se evita iniciar dos descargas simultáneas.
- La imagen decorativa es opcional: si no está disponible, se conserva el diseño vectorial del informe. Las fuentes locales se cargan al preparar la descarga.
- La herramienta sigue identificando sus datos como una simulación educativa; el PDF no presenta los resultados como predicciones operacionales ni como una evaluación de seguridad o potencia eléctrica.

## Ejecutar

```bash
npm ci
npm start
```

Abre `http://localhost:4200/comparar`, calcula los resultados y pulsa **Exportar resultados (.pdf)**. Se descargará `lunavia-comparacion.pdf`, sin abrir un diálogo de impresión. No se requiere servidor adicional, claves API ni servicios externos.

## Dependencias y archivos

Se añaden `pdf-lib` 1.17.1 y `@pdf-lib/fontkit` 1.1.1 con versiones fijadas. El generador se carga bajo demanda al exportar. Los paquetes y sus licencias corresponden a sus autores; documentación: https://pdf-lib.js.org/.

La configuración de Angular permite explícitamente `pako`, el módulo de compresión CommonJS utilizado por estas dependencias.

- `src/app/pages/comparar/comparison-report.ts`: contrato de datos compartido entre las descargas.
- `src/app/pages/comparar/comparison-pdf.ts`: composición y generación del documento.
- `src/app/pages/comparar/comparison-pdf.spec.ts`: pruebas del archivo PDF y de sus casos límite.
- `src/app/pages/comparar/comparar.ts`, `.html`, `.css`: botones, estado de preparación y captura de datos.
- `public/fonts/inter-report-regular.ttf`, `inter-report-semibold.ttf`: fuentes del informe.

Las demás pantallas, texturas, datos y cálculos conservan sus archivos originales.

## Validación

```bash
npm run build
npm test -- --watch=false
```

Se verifican 22 pruebas unitarias. La revisión en navegador descarga PDFs reales con ventaja de A, ventaja de B, prioridad conjunta, empate, imagen no disponible y edición de filtros durante la generación. También comprueba la descarga JSON y los botones en escritorio y móvil.

Los PDFs se vuelven a abrir para comprobar sus dos páginas A4, las fuentes incrustadas, las cifras y coordenadas, y los límites del texto. Se renderizan y revisan las páginas para verificar el diseño.
