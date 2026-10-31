# Selección de sitios lunares: globo 3D y vistas de contexto

Esta versión continúa sobre `LUNAVIA_panel_lunar_corregido(1).zip`. La portada del Sol y el cuadro de Exploración lunar se mantienen.

## Cambios

- La Luna se representa con una esfera 3D, un mapa de color y relieve. Se puede girar, acercar, alejar, orientar hacia el polo sur y restablecer.
- El encuadre se ajusta al ancho y al alto disponibles, incluido el zoom máximo. En escritorio los datos se desplazan dentro de la tarjeta, manteniendo la Luna completa. En teléfono la página se organiza en una columna.
- El fondo incluye estrellas y nebulosidad tenue.
- Cada región tiene una imagen de contexto diferente, con crédito y enlace a su fuente.
- La selección funciona desde los marcadores o desde las dos tarjetas inferiores y conserva el paso a Analizar y Comparar.
- Los controles también admiten teclado: flechas para girar, `+` y `−` para zoom y `Inicio` para restablecer.

La escena dibuja nuevos fotogramas al interactuar o cambiar de tamaño; no mantiene una animación continua ni añade bloom a esta pantalla.

## Ubicación de los marcadores

Se utilizan las latitudes y longitudes existentes en `lunar-sites.ts`. Las dos regiones están muy próximas al polo sur; sus etiquetas se desplazan sobre la pantalla y una línea las conecta con su posición. Las etiquetas no representan una separación geográfica ampliada del terreno.

Las imágenes del panel muestran el contexto regional. No son fotografías del centro exacto de cada ROI ni sustituyen los productos topográficos de 5 m/píxel. La iluminación y el relieve del globo están realzados para visualizarlo; no se utilizan para calcular las métricas de visibilidad.

## Ejecutar

Dentro de la carpeta `lunavia`:

```bash
npm ci
```

```bash
npm start
```

Abrir `http://localhost:4200/sitios`.

## Archivos de la corrección

- `src/app/pages/sitios/sitios.ts`, `.html` y `.css`: pantalla y tarjeta de detalles.
- `src/app/pages/sitios/lunar-globe.ts`, `.html` y `.css`: modelo, cámara, controles, cuadrícula y marcadores.
- `src/app/pages/sitios/lunar-geometry.ts` y `.spec.ts`: coordenadas, encuadre y pruebas geométricas.
- `src/app/pages/sitios/lunar-site-visuals.ts`: correspondencia entre región e imagen.
- `public/textures/lunar-*`: color, elevación y normales del globo.
- `public/images/lunar/`: imágenes de contexto de las regiones.

Para añadir otra región, se puede ampliar `LUNAR_SITES` con sus coordenadas y proporcionar una entrada con imagen y crédito en `LUNAR_SITE_VISUALS`. Esta revisión conserva los dos sitios y sus datos originales.

## Recursos y créditos

### Globo lunar

Fuente: [NASA SVS, CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/), mapas de LRO/LROC y LOLA.

- Color: [lroc_color_poles_4k.tif](https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_4k.tif), convertido a JPEG de 4096 × 2048 para el navegador.
- Elevación: [ldem_16_uint.tif](https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif), normalizada para desplazamiento visual y derivación del mapa de normales. La conversión a metros relativos a 1737,4 km es `valor × 0,5 − 10000`.
- Las normales se derivan del gradiente de elevación, realzado visualmente; el factor longitudinal se limita cerca de los polos para estabilizar la visualización. El archivo WebP se comprime para reducir la descarga. Estas texturas no tienen la resolución de los DEM regionales.

### Connecting Ridge

Imagen LROC NAC M1348682369LR de la cresta Shackleton–de Gerlache.

Crédito: **NASA/GSFC/Arizona State University**.

Fuente: [Traversing the Shackleton de Gerlache Ridge](https://lroc.im-ldi.com/images/1247).

La [política de LROC](https://lroc.im-ldi.com/about/terms) permite el uso educativo de sus imágenes con crédito. Revisar esa política para otros usos.

### Shackleton Rim

Visualización del entorno de Shackleton basada en el DEM LOLA, no una fotografía del suelo tomada desde el sitio.

Crédito: **NASA's Scientific Visualization Studio**, visualización de Ernie Wright.

Fuente: [Visualizing Shackleton Crater](https://svs.gsfc.nasa.gov/4716/), recurso `shackleton_print.jpg`.

## Verificar

```bash
npm run build
```

```bash
npm test -- --watch=false
```

Las pruebas de geometría comprueban el polo y el meridiano, la proximidad de los dos sitios y que la esfera no salga del canvas en distintas relaciones de aspecto. La revisión de navegador comprueba giro, zoom, selección, cambio de imagen, vista polar, restablecimiento, navegación y adaptación a portátil y teléfono.
