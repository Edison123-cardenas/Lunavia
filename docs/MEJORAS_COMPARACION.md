# Mejoras de la pantalla de comparación

Aplicadas sobre `LUNAVIA_diseno_analisis_mejorado(1).zip`.

## Los siete cambios

1. **Filas alineadas.** Las dos tarjetas conservan el mismo orden y altura de indicadores cuando se muestran una al lado de la otra. «Mejor» aparece junto al número; ya no añade una línea debajo de la fila. Se reserva el mismo espacio para valores y distintivos en ambas regiones.
2. **Diferencias en horas.** El indicador favorable muestra cuánto cambia: por ejemplo, «88 h más de Sol visible» o «8 h menos sin ver la Tierra». Para visibilidad gana el valor mayor; para las interrupciones máximas gana el menor. La diferencia se presenta con la misma precisión de una décima de hora que las métricas.
3. **Colores coherentes.** Sol e interrupción solar usan amarillo; Tierra e interrupción terrestre usan celeste en las dos tarjetas. El tiempo conjunto usa violeta. Los distintivos A/B conservan amarillo/celeste para identificar las regiones, y las ventajas usan un distintivo verde con texto.
4. **Nombres claros.** Se usan «Sol visible», «Tierra visible», «Mayor tiempo sin ver el Sol», «Mayor tiempo sin ver la Tierra» y «Sol y Tierra visibles a la vez».
5. **Conclusión según la prioridad.** El selector está en los filtros superiores. El indicador elegido se resalta en ambas tarjetas. La conclusión identifica la región favorable, la diferencia y los dos valores; cambia al elegir cualquiera de las cinco prioridades. Empates y periodos vacíos se distinguen sin atribuir una ventaja inexistente.
6. **Diseño coherente con Analizar.** Título de 32 px en escritorio, control graduado de 0° a 5° con pasos de 0,5°, valor destacado, coordenadas de 12 px, mayor contraste y distribución adaptable. En móvil las tarjetas se apilan y sus filas se reorganizan para evitar recortes.
7. **Descarga identificada.** El botón indica «Exportar resultados (.json)» y explica que el archivo incluye la configuración y las métricas de A/B. Se conserva el nombre `lunavia-comparacion.json`, el formato JSON y los campos del archivo anterior.

## Coherencia de los resultados

Los filtros de fecha y margen se aplican mediante **Actualizar comparación**. Si hay cambios pendientes se indica en pantalla. Mientras tanto, una exportación usa la configuración del último cálculo, para que coincida con las métricas que se ven. Cambiar la prioridad no modifica las métricas; modifica el criterio con el que se comparan.

Cambiar de región recalcula ambas tarjetas y conserva la regla existente de comparar dos sitios distintos. Si las fechas no generan muestras válidas, se muestran guiones y una explicación; la exportación se desactiva.

Se mantienen los avisos de simulación educativa y los límites existentes. Los cálculos de visibilidad, el proveedor de datos, las coordenadas, las otras pantallas y los recursos gráficos conservan sus archivos originales.

## Archivos

- `src/app/pages/comparar/comparar.ts`, `.html`, `.css`: controles, tarjetas, filas y exportación.
- `src/app/pages/comparar/comparison-presentation.ts`: diferencias, dirección favorable, empates y conclusiones.
- `src/app/pages/comparar/comparison-presentation.spec.ts`: pruebas de ventajas, sentido de comparación, intercambio A/B, empates, datos ausentes, precisión y conclusión numérica.

## Ejecutar y verificar

```bash
npm ci
npm start
npm run build
npm test -- --watch=false
```

Abre `http://localhost:4200/comparar`.

Con el periodo 14/11/2026–14/12/2026 y margen de 0°, Connecting Ridge conserva 538 h de Sol visible frente a 450 h de Shackleton Rim. La diferencia es de 88 h. Bajo la prioridad de menor tiempo sin ver la Tierra, los intervalos máximos son 255 h y 263 h: la diferencia es de 8 h.

## Validación

- Diecinueve pruebas unitarias, incluidas las doce existentes.
- Compilación de producción.
- Navegador: cinco prioridades, cambio del lado favorable, alineación de filas, colores, margen por teclado/deslizador, archivos JSON descargados y leídos, exportación con cambios pendientes, empates y ausencia de datos.
- Revisión de la distribución entre 320 y 1920 px de ancho, sin desplazamiento horizontal ni recortes en las filas.
- Comparación de archivos originales para comprobar que el trabajo se limita a Comparar y su documentación.
