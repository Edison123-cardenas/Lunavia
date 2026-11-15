# Trabajo separado para cuatro integrantes

Asignación original. Consulta el [estado de la integración](INTEGRACION.md) para ver qué se incorporó y qué queda pendiente.

La aplicación ya tiene navegación, estado, pantallas, métricas, reproducción temporal, comparación y exportación. Las siguientes tareas pueden desarrollarse en paralelo sin rehacer el trabajo existente.

## Trabajo visual ya cubierto

La escena inicial ya anima la rotación del Sol y su corona, la órbita y rotación de la Tierra, el desplazamiento independiente de las nubes y la órbita y rotación de la Luna. También conserva pausa, reanudación y restablecimiento. Esta parte no necesita asignarse a los cuatro integrantes restantes.

Las velocidades están aceleradas para que el movimiento sea perceptible durante la presentación; no representan tiempo astronómico real.

## Integrante 1 Datos de JPL Horizons

Responsabilidad: crear un proceso externo que consulte Sol y Tierra para Site01 y Site04, conserve la respuesta original y genere archivos compatibles con `EphemerisSample`.

No modificar componentes visuales. Entregar un proveedor nuevo o archivos JSON y pruebas contra al menos diez filas de la respuesta original.

Cierre: cambiar el proveedor no requiere modificar `analizar` ni `comparar`.

## Integrante 2 Horizonte de terreno LOLA

Responsabilidad: recortar los LDEM de PGDA, definir el observador y calcular altura angular del terreno por azimut. Documentar proyección, marco, radio lunar, alcance y resolución.

No activar el modo de relieve hasta validar las coordenadas y comprobar varios azimuts manualmente.

Cierre: entregar un perfil de 0° a 359° por sitio y una función que compare elevación del cuerpo contra ese perfil.

## Integrante 3 Validación y cobertura científica

Responsabilidad: probar intervalos, bordes, datos ausentes, pasos de 60/10/1 minutos y sensibilidad al margen. Comparar resultados con Horizons y con patrones generales de PGDA/SVS.

Cierre: registro reproducible de entrada, resultado esperado, observado y corrección. Añadir pruebas unitarias sin alterar las métricas para forzar una historia.

## Integrante 4 Accesibilidad traducción y entrega

Responsabilidad: terminar inglés/español en las nuevas pantallas, navegación por teclado, etiquetas, contraste, reducción de movimiento, prueba móvil y documentación de licencias.

Cierre: recorrido completo sin mouse, sin desbordes a 360 px y fuentes visibles en la exportación y la página del proyecto.

## Reglas de integración

- Integrante 1 es propietario de un nuevo directorio `data-pipeline/` y del proveedor de datos.
- Integrante 2 es propietario de `terrain/` y de los perfiles JSON.
- Integrante 3 trabaja en archivos `*.spec.ts` y documentación de validación.
- Integrante 4 trabaja en traducciones, accesibilidad y contenido; debe coordinar antes de cambiar estilos globales.
- Solo una persona modifica `app.routes.ts`, `lunar-models.ts` o `lunavia-state.service.ts` a la vez.
