# Mejoras del diseño de la pantalla de análisis

Aplicadas sobre `LUNAVIA_horizonte_lunar_corregido(1).zip`.

## Los siete cambios

1. **Título compacto.** «Horizonte lunar» pasa de 39 a 32 px en escritorio, con menos espacio superior y un subtítulo de 14 px. En móvil se adapta a 29 px.
2. **Margen graduado.** El deslizador muestra marcas de 0° a 5°, mantiene incrementos de 0,5° y destaca el valor seleccionado con un número de 28 px. Tiene etiqueta accesible y responde al teclado.
3. **Jerarquía de resultados.** Las horas de Sol y Tierra son las dos tarjetas principales, con números de 32 px, iconos vectoriales y tonos amarillo/celeste. Los intervalos sin visibilidad se presentan debajo en filas más compactas con números de 20 px.
4. **Nombres claros.** Los indicadores secundarios se llaman «Mayor tiempo sin ver el Sol» y «Mayor tiempo sin ver la Tierra».
5. **Reproducción por días.** La fracción de muestras se sustituye por «Día 21 de 30», según el instante real del análisis. Se conserva la fecha y hora UTC en la cabecera. El último instante de un periodo de 30 días muestra «Día 30 de 30», sin añadir un día 31. Editar fechas sin pulsar «Actualizar análisis» no modifica el contador de los datos que aún se están reproduciendo.
6. **Rótulo único de 0°.** Cuando el margen es cero aparece una sola guía con «Horizonte ideal · margen 0°». Al subirlo reaparecen las dos guías y la banda entre ellas.
7. **Textos legibles.** Coordenadas, explicación del margen y enlace de fuente pasan de 10 a 12 px, con más contraste. También se refuerzan los textos secundarios del resumen, el aviso de simulación y la leyenda temporal.

## Adaptación de la distribución

La escena conserva el paisaje y los astros existentes. Los paneles de la pantalla de análisis se adaptan a escritorio, tableta y móvil. Las columnas admiten encogerse sin provocar desplazamiento horizontal; las tarjetas de visibilidad se colocan juntas en móvil. Los controles se desactivan cuando no hay un periodo válido y el contador muestra «Sin datos».

Los archivos de datos, los cálculos de visibilidad, las texturas, el renderizador de astros y las demás pantallas conservan su contenido original.

## Archivos

- `src/app/pages/analizar/analizar.html`, `.css`, `.ts`: presentación, controles y contador.
- `src/app/pages/analizar/horizon-scene.html`, `.css`: rótulo único y tamaños de texto de la escena.
- `src/app/pages/analizar/period-progress.ts`: cálculo del día dentro del periodo analizado.
- `src/app/pages/analizar/period-progress.spec.ts`: casos de inicio, cambio de día, final, otras duraciones y periodos inválidos.

## Ejecutar

```bash
npm ci
npm start
```

Abre `http://localhost:4200/analizar`.

## Verificar

```bash
npm run build
npm test -- --watch=false
```

Se verifican doce pruebas unitarias. La revisión en navegador comprueba los siete cambios, el contador por días y su último instante, los cambios de margen mediante teclado, la reproducción y pausa, los resultados originales de Shackleton Rim (257 h de Sol y 210 h de Tierra para el periodo 14/11–14/12/2026 con margen de 1°), el periodo vacío y la navegación a comparación.

La distribución se revisa desde 320 hasta 1920 px de ancho, sin desplazamiento horizontal de la página.
