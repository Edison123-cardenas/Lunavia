# Corrección de la ilustración de horizonte lunar

Se ha trabajado sobre `LUNAVIA_seleccion_sitios_3D(1).zip`. El cambio visual se limita a la escena central de **Analizar → Horizonte lunar**; la configuración, las fechas, los indicadores, la navegación y la línea temporal conservan su funcionamiento y diseño.

## Cambios

- Paisaje lunar con rocas, relieve, sombras y cielo estrellado inspirado en el mockup. El recurso es una ilustración generada, no una fotografía ni un modelo topográfico del sitio seleccionado.
- Sol con textura de superficie y halo suave. Tierra con esfera texturizada, nubes, iluminación y borde atmosférico. Se reutilizan las texturas incluidas en el ZIP original.
- Banda translúcida dorada entre el horizonte ideal y el margen elegido, con guías discontinuas, nombres y una marca vertical de separación.
- Sol, Tierra y margen usan la misma escala angular: a igual elevación, el centro del cuerpo coincide exactamente con la guía correspondiente.
- La reproducción y el deslizador temporal actualizan las posiciones. El temporizador notifica cada avance a la detección de cambios de Angular para que la escena se refresque durante la reproducción. La imagen de fondo no contiene astros ni guías pegados.
- Los cuerpos con elevación negativa se muestran atenuados y con la etiqueta «Bajo el horizonte» como referencia esquemática. No representan cuerpos visibles a través del terreno.
- El panorama muestra los 360° de azimut; la escala vertical y los tamaños de los astros están ampliados para facilitar la lectura. No intervienen en los cálculos.
- Renderizado bajo demanda: no mantiene una animación GPU cuando la reproducción está pausada. Libera geometrías, materiales, texturas y contexto al salir de la pantalla.
- Si WebGL no está disponible, conserva el paisaje, las guías, las etiquetas y las representaciones texturizadas de los cuerpos.

## Archivos

- `src/app/pages/analizar/horizon-scene.ts`, `.html`, `.css`: nueva escena central.
- `src/app/pages/analizar/horizon-projection.ts`: proyección compartida del margen y las posiciones.
- `src/app/pages/analizar/horizon-projection.spec.ts`: pruebas de coherencia angular y encuadre de las dos regiones.
- `src/app/pages/analizar/analizar.ts`, `.html`, `.css`: conexión de la escena con los datos existentes y retirada de la ilustración CSS anterior.
- `public/images/lunar/horizon-landscape.png`: fondo local, disponible sin servicios externos.

Las pantallas de exploración del sistema, selección lunar y comparación, los datos, las métricas y las texturas existentes no se modifican.

## Recurso visual

Creado mediante la herramienta integrada **imagegen**, usando el mockup aportado como referencia. Guardado en `public/images/lunar/horizon-landscape.png`. Se mantiene como recurso ilustrativo independiente de las coordenadas PGDA/LOLA.

Prompt utilizado:

> Use case: compositing. Asset type: production background plate for the central lunar-horizon illustration in an interactive website. Input image 1 is the user's exact selected mockup/reference. Extract and recreate ONLY the realistic lunar landscape and star-sky scene from its central-left illustration as a clean standalone panoramic background asset, with NO interface whatsoever. The moon landscape should closely match that illustration: cold neutral gray dusty regolith, convincing detailed small craters and scattered angular rocks, a few larger foreground rocks at the lower corners, low distant crater-rim ridges. Camera from human eye height on the moon, looking across open lunar terrain. Compose a very wide panoramic image, roughly 2.4:1 landscape. Upper 60 percent is deep black/navy space with delicate irregular tiny stars and a very subtle faint Milky Way toward the right; no atmospheric blue horizon glow. The far lunar ground skyline lies around 61 percent down, with low ridges no taller than 4 percent of image height. The bottom 39 percent is richly detailed, naturally lit gray moon surface, crisp rocks, low raking sunlight from upper left, deep charcoal shadows but legible terrain. Match the realism and restrained contrast of the reference lunar surface, with rocks and terrain extending all the way to the bottom edge. IMPORTANT remove the reference Sun, Earth, yellow margin band, all lines, labels, text, UI panels, borders, arrows, controls and logos. No celestial spheres, no yellow graphics: those are added separately by live code. This is an illustrative artwork, not an exact photograph or scientific terrain dataset. Avoid fantasy mountains, tall cliffs, giant boulders blocking the middle, astronauts, spacecraft, blue snow, evenly-spaced patterned stars. Output the full-bleed clean landscape plate only, high detail.

## Ejecutar y verificar

```bash
npm ci
npm start
npm run build
npm test -- --watch=false
```

En la aplicación, abre `/analizar`. Cambia el margen entre 0° y 5° para ver la banda actualizarse. Pulsa **Actualizar análisis** para recalcular los indicadores. Reproduce o desplaza el control temporal para comprobar el movimiento del Sol y la Tierra.

## Validación

- Compilación de producción y nueve pruebas unitarias.
- Prueba en navegador de carga del paisaje y de las tres capas terrestres, margen de 0°, 1°, 2° y 5°, cambio de sitio, reproducción, pausa, desplazamiento temporal, periodo sin datos y navegación a comparación.
- Revisión visual en escritorio y en una pantalla móvil de 390 px. Verificación del tamaño del canvas y de las etiquetas tras redimensionar.
- Comparación de los archivos originales: únicamente cambian la integración de la escena de análisis y el README; los datos, los cálculos y las demás pantallas mantienen sus archivos originales.
