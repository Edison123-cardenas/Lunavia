# Corrección de la corona y el plasma del Sol

Esta revisión parte de `LUNAVIA_casimemato.zip` y corrige el resplandor recortado que se veía al cambiar el ángulo de la cámara.

## Qué causaba el marco

El efecto anterior utilizaba un `PlaneGeometry` cuadrado que se orientaba hacia la cámara en cada fotograma. El shader dibujaba destellos cuyo desvanecimiento podía extenderse fuera del plano: de ahí el borde recto y los extremos cortados. Las protuberancias ya tenían geometría, pero su deformación era muy pequeña, por lo que el conjunto conservaba un aspecto plano.

## Qué cambia

- `solar-corona.ts`, nuevo: calcula la emisión a través de un volumen esférico mediante integración de rayos. La densidad ocupa coordenadas 3D del Sol y se desvanece antes de alcanzar el límite del volumen. Los flujos se curvan, avanzan hacia fuera y cambian de forma.
- `solar-prominences.ts`: distribuye regiones de plasma por toda la esfera y crea bucles con profundidad. Los extremos permanecen anclados a la superficie; el cuerpo de cada bucle se deforma y sus corrientes luminosas se desplazan. Las geometrías se agrupan en dos mallas para reducir llamadas de dibujo.
- `solar-bloom.ts`: omite el volumen durante el pase auxiliar de bloom y restaura su visibilidad al terminar. Esto evita recalcular la corona dos veces y evita que la malla envolvente oculte el brillo de la fotosfera.
- `explorar.ts`: integra los efectos nuevos y les pasa el mismo tiempo de animación. Pausar, reanudar y restablecer actúan sobre todo el Sol.

La textura y el shader de la superficie, la rotación y el movimiento general del Sol se conservan. También se conserva el resto de la aplicación de este ZIP, incluidas las pantallas de sitios, análisis y comparación.

El efecto es una representación visual ilustrativa, no una simulación física del plasma solar.

## Cómo abrir esta versión

1. Extraer el ZIP y abrir la carpeta `lunavia` en Visual Studio Code.
2. Abrir una terminal en esa carpeta.
3. Instalar las dependencias:

```bash
npm ci
```

4. Iniciar el proyecto:

```bash
npm start
```

5. Abrir `http://localhost:4200`.

Si el servidor anterior estaba abierto, detenerlo con Ctrl+C antes de volver a iniciarlo. El ZIP contiene el código y los recursos del proyecto; las dependencias se instalan con `npm ci`.

## Aplicar solo la corrección a una copia del mismo proyecto

Copiar estos cuatro archivos en `src/app/pages/explorar/`:

1. `explorar.ts`
2. `solar-corona.ts` — archivo nuevo, también debe copiarse.
3. `solar-prominences.ts`
4. `solar-bloom.ts`

Esta sustitución está preparada para la versión enviada en `LUNAVIA_casimemato.zip`. Si otra persona ha cambiado después `explorar.ts`, integrar sus cambios en lugar de sobrescribirlos.

## Comprobación visual

- Alejar la cámara hasta ver el Sol completo y girar a su alrededor: las regiones de plasma pasan por delante y por detrás de la esfera, y la corona presenta estructuras distintas desde cada ángulo.
- Observar durante varios segundos: los flujos exteriores se curvan y se desplazan; no dependen únicamente del giro de la superficie.
- Pausar: se detienen tanto la corona como los bucles.
- Mover la cámara mientras está pausado: cambia la perspectiva de las estructuras congeladas.
- Restablecer: se recuperan el encuadre y el tiempo iniciales.

La corona tiene un límite esférico exterior de 1,72 radios solares y su densidad llega a cero a 1,65 radios. Ese margen evita que el borde de la malla corte los destellos. El presupuesto de integración se adapta a 24 muestras en escritorio y 18 en ventanas pequeñas.

## Verificación técnica

```bash
npm run build
```

```bash
npm test -- --watch=false
```

Además de las pruebas existentes se comprobó en Chromium con WebGL la compilación de los shaders, la perspectiva frontal/lateral/posterior y desde arriba, el movimiento independiente de los halos, la pausa determinista, el restablecimiento y la adaptación a teléfono. Las capturas utilizadas para revisar los efectos son material de comprobación local y no forman parte del proyecto.
