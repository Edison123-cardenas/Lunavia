## Integración y verificación funcional de JPL Horizons

**Fecha:** 13 de noviembre de 2026  
**Responsable:** Integrante 1  
**Estado:** Integración técnica comprobada; revisión científica final pendiente.

### Resultados obtenidos

Se descargaron efemérides del Sol y la Tierra desde dos ubicaciones del polo sur lunar mediante NASA/JPL Horizons.

El periodo consultado comprende desde el 14 de noviembre hasta el 14 de diciembre de 2026, con intervalos de 10 minutos.

Se obtuvieron 4.321 muestras por sitio, incluyendo el extremo final. Las respuestas originales se conservaron para permitir su revisión.

El procesamiento se comprobó mediante cinco pruebas automatizadas y la verificación de los registros transformados. Se generaron además 10 registros de evidencia por sitio.

### Integración con Angular

Se integró un proveedor que utiliza los archivos JSON descargados sin depender de una conexión permanente con Horizons.

Los archivos se cargan como recursos separados del paquete JavaScript inicial, lo que redujo su tamaño de aproximadamente 1,36 MB a 271,69 KB.

La compilación de producción finalizó correctamente y las 34 pruebas automatizadas existentes aprobaron.

### Comprobaciones funcionales

Para el periodo del 14/11/2026 al 14/12/2026, con margen angular de 0°, la interfaz presentó:

| Sitio | Sol visible | Tierra visible |
|---|---:|---:|
| Connecting Ridge | 720 h | 283 h |
| Shackleton Rim | 720 h | 288 h |

Se comprobó también que, cuando se solicita un periodo que termina el 15/12/2026, la aplicación presenta el estado «Sin datos» y no muestra duraciones ficticias.

### Limitaciones

Los resultados utilizan efemérides descargadas y un modelo geométrico de horizonte ideal. La visualización del terreno es esquemática.

No se han incorporado perfiles de obstrucción del relieve lunar. Tampoco se evalúan la producción de energía, la calidad de los enlaces de telecomunicaciones ni la seguridad de aterrizaje.

Las comprobaciones realizadas validan el procesamiento y la integración técnica. No representan una validación científica independiente de las efemérides.

### Conclusión

La integración de JPL Horizons funciona correctamente en las pantallas de análisis examinadas. Se verificó la descarga, el procesamiento, la carga de datos, la compilación y el tratamiento de fechas fuera de cobertura.

Queda pendiente verificar la pantalla de comparación con las efemérides descargadas y completar la revisión científica de las referencias y supuestos utilizados.
## Verificación final de la pantalla Comparar

**Fecha:** 13/11/2026  
**Prueba:** Integración de efemérides NASA/JPL Horizons en la comparación de dos regiones.

### Configuración utilizada

- Escenario A: Connecting Ridge, PGDA Site 01.
- Escenario B: Shackleton Rim, PGDA Site 04.
- Inicio: 14/11/2026 a las 00:00 UTC.
- Fin: 14/12/2026 a las 00:00 UTC.
- Margen angular: 0°.
- Modelo: horizonte ideal.
- Prioridad: Más Tierra visible.
- Resolución indicada por la interfaz: 60 minutos.

### Resultados observados

| Métrica | Escenario A | Escenario B |
|---|---:|---:|
| Sol visible | 720 h | 720 h |
| Mayor tiempo sin ver el Sol | 0 h | 0 h |
| Tierra visible | 283 h | 288 h |
| Mayor tiempo sin ver la Tierra | 342 h | 339 h |
| Sol y Tierra visibles simultáneamente | 283 h | 288 h |

La aplicación mostró a Shackleton Rim como alternativa preferible bajo la prioridad seleccionada, debido a que presenta 5 horas adicionales de visibilidad terrestre respecto a Connecting Ridge.

Las métricas coinciden con los valores mostrados previamente en la pantalla Análisis para la misma configuración.

**Resultado de la prueba: APROBADA.**

### Comprobaciones adicionales

Se verificó que la pantalla identifica a NASA/JPL Horizons como proveedor de las efemérides descargadas.

La aplicación también informa que los resultados utilizan horizonte ideal y que las métricas son estimaciones discretas con muestreo de 60 minutos.

La comparación reconoce correctamente los empates en visibilidad solar y no presenta un ganador universal.

### Limitaciones

Los datos corresponden a efemérides descargadas, no a consultas en tiempo real.

Las métricas se calculan utilizando el horizonte ideal y el centro geométrico de los cuerpos. No consideran las obstrucciones reales del terreno lunar.

Aunque la integración técnica ha sido comprobada, todavía se requiere revisión científica adicional de los marcos de referencia y la compatibilidad con los productos topográficos.

### Conclusión

La integración de las efemérides NASA/JPL Horizons en las pantallas de Análisis y Comparación funciona de manera coher