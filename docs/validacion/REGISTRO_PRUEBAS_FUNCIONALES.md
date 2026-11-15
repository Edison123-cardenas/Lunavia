# LUNAVIA — Registro de pruebas funcionales

**Proyecto:** LUNAVIA — NASA Space Apps Challenge 2026  
**Módulo:** Validación y cobertura científica  
**Responsable:** Integrante 3  
**Estado:** Validación funcional parcial completada

## 1. Objetivo

Verificar que las principales funcionalidades de LUNAVIA permitan seleccionar regiones del polo sur lunar, configurar periodos de análisis y visualizar los resultados correspondientes.

También se busca comprobar que la aplicación diferencie los resultados ilustrativos de los datos científicos reales, evitando presentar información simulada como si fuera una predicción astronómica validada.

## 2. Entorno de pruebas

- Aplicación: LUNAVIA.
- Framework: Angular.
- Visualización tridimensional: Three.js.
- Pruebas automatizadas: Vitest.
- Entorno: Windows, Visual Studio Code.
- Servidor local: http://localhost:4200.
- Modelo utilizado: horizonte ideal.
- Fuente actual de las posiciones: simulación educativa local.

## 3. Resultados de pruebas automatizadas

Se ejecutaron los siguientes comandos:

```bash
npx ng test --watch=false --include="src/app/core/ephemeris-validation.spec.ts"
npm test -- --watch=false
npm run build
```

Los resultados obtenidos fueron:

| Comprobación | Resultado | Estado |
|---|---|---|
| Pruebas del Integrante 3 | 12 de 12 aprobadas | OK |
| Pruebas completas del proyecto | 34 de 34 aprobadas | OK |
| Archivos de pruebas | 8 de 8 aprobados | OK |
| Compilación de producción | Finalizada correctamente | OK |
| Inicio de la aplicación | Pantalla de exploración cargada | OK |

Las pruebas automatizadas comprueban intervalos temporales, límites del periodo, muestras ausentes, ángulos inválidos y sensibilidad del margen angular.

Estos resultados verifican los casos de prueba implementados, pero no constituyen por sí mismos una validación independiente de las posiciones astronómicas.

## 4. Pruebas funcionales

### PF-001 — Selección de Connecting Ridge

**Procedimiento:** Ingresar a la pantalla de selección lunar y elegir PGDA Site 01.

**Resultado esperado:** La aplicación debe mostrar el nombre Connecting Ridge, las coordenadas correspondientes y su fuente.

**Resultado observado:** Se muestra Connecting Ridge con las coordenadas −89.46°, 222.13° E, la referencia PGDA Site 01 y las opciones para analizar y añadir a comparación.

**Estado:** OK.

### PF-002 — Selección de Shackleton Rim

**Procedimiento:** Cambiar la selección desde Connecting Ridge hasta PGDA Site 04.

**Resultado esperado:** La ficha debe actualizar el sitio y sus coordenadas, sin conservar incorrectamente los datos del sitio anterior.

**Resultado observado:** La aplicación muestra Shackleton Rim, coordenadas −89.77°, 203.29° E y la referencia NASA GSFC PGDA — LOLA Site 04.

**Estado:** OK.

### PF-003 — Análisis de Connecting Ridge

**Procedimiento:** Abrir la pantalla de análisis con Connecting Ridge seleccionado.

**Configuración observada:**

- Inicio: 14/11/2026.
- Fin: 14/12/2026.
- Margen angular: 0°.
- Paso temporal indicado: 60 minutos.
- Duración analizada: 720 horas.

**Resultados mostrados:**

| Métrica | Valor |
|---|---:|
| Sol visible | 538 h |
| Tierra visible | 316 h |
| Interrupción solar máxima | 182 h |
| Interrupción terrestre máxima | 255 h |
| Ventana conjunta | 200 h |

**Estado:** Visualización comprobada.

Los valores se registran como salidas de una simulación educativa, no como resultados científicos reales.

### PF-004 — Análisis de Shackleton Rim

**Procedimiento:** Seleccionar Shackleton Rim y abrir su análisis.

**Configuración observada:**

- Inicio: 14/11/2026.
- Fin: 14/12/2026.
- Margen angular: 0°.
- Paso temporal indicado: 60 minutos.
- Duración analizada: 720 horas.

**Resultados mostrados:**

| Métrica | Valor |
|---|---:|
| Sol visible | 450 h |
| Tierra visible | 301 h |
| Interrupción solar máxima | 270 h |
| Interrupción terrestre máxima | 263 h |
| Ventana conjunta | 113 h |

**Estado:** Visualización comprobada.

La aplicación presenta valores diferentes para ambos sitios. Esto demuestra que la interfaz muestra resultados asociados a cada selección, pero no confirma todavía su exactitud astronómica.

### PF-005 — Cambio de periodo y margen angular

**Procedimiento:** Modificar el periodo de Shackleton Rim y aumentar el margen angular.

**Configuración observada:**

- Inicio: 25/11/2026.
- Fin: 01/01/2027.
- Margen angular: 1.5°.
- Paso temporal indicado: 60 minutos.
- Duración analizada: 888 horas.

**Resultados mostrados:**

| Métrica | Valor |
|---|---:|
| Sol visible | 111 h |
| Tierra visible | 357 h |
| Interrupción solar máxima | 394 h |
| Interrupción terrestre máxima | 458 h |
| Ventana conjunta | 0 h |

**Estado:** Visualización comprobada.

Se observa que la interfaz muestra el margen de 1.5° y las métricas correspondientes a la configuración presentada.

No es posible atribuir la variación de las horas visibles únicamente al margen angular, porque también se modificó el periodo de análisis.

### PF-006 — Identificación del carácter ilustrativo

**Procedimiento:** Revisar los avisos presentes en la pantalla de análisis.

**Resultado esperado:** Los resultados simulados deben identificarse como ilustrativos y no como información científica certificada.

**Resultado observado:** La aplicación presenta los avisos «Simulación educativa local» y «Vista ilustrativa». También indica que los resultados no son márgenes certificados por NASA.

**Estado:** OK.

## 5. Observaciones

La interfaz permite seleccionar dos regiones lunares y visualizar su información correspondiente.

Los análisis presentan métricas de visibilidad solar, visibilidad terrestre, interrupciones y ventanas conjuntas.

La aplicación muestra correctamente unidades en horas y grados, además de identificar UTC en la visualización temporal.

Los resultados observados corresponden al proveedor de simulación educativa local. Por lo tanto, no deben utilizarse todavía para conclusiones científicas sobre las condiciones reales de los sitios.

## 6. Validaciones pendientes

- Contrastar al menos 10 registros por sitio con las respuestas originales de JPL Horizons.
- Comprobar las coordenadas del observador, la escala temporal y las unidades de las efemérides.
- Verificar los límites de cobertura con series reales.
- Comparar cualitativamente las condiciones de iluminación con PGDA 69 y NASA SVS.
- Comprobar el efecto del margen utilizando exactamente el mismo sitio y periodo.
- Registrar las pruebas completas de la pantalla Comparar.
- Verificar el comportamiento ante datos ausentes dentro de la interfaz.

## 7. Conclusión

Las pruebas automatizadas ejecutadas finalizaron satisfactoriamente, con 34 casos aprobados en ocho archivos, incluidos los 12 casos implementados para el Integrante 3.

Las capturas de la aplicación permiten comprobar la selección de los sitios y la presentación de los análisis con diferentes configuraciones.

La validación científica completa continúa pendiente hasta disponer de efemérides reales, evidencia de sus fuentes originales y comprobaciones reproducibles.

**Estado general:** Primera fase de validación automatizada y revisión funcional documentadas. Validación científica externa pendiente.


### PF-008 — Cambio de prioridad a mayor visibilidad solar

**Objetivo:** Verificar que la comparación actualice su conclusión cuando el usuario cambia la prioridad seleccionada.

**Configuración:**
- Escenario A: Connecting Ridge.
- Escenario B: Shackleton Rim.
- Periodo UTC: 25/11/2026 al 01/01/2027.
- Margen angular: 1.5°.
- Prioridad: Más Sol visible.

**Resultado esperado:** La aplicación debe comparar las horas de visibilidad solar de ambos escenarios e identificar la opción con mayor duración, explicando la diferencia.

**Resultado observado:**

| Escenario | Sol visible |
|---|---:|
| Connecting Ridge (A) | 268 h |
| Shackleton Rim (B) | 111 h |
| Diferencia | 157 h |

La aplicación muestra «157 h más de Sol visible» y explica que Connecting Ridge presenta 268 horas frente a las 111 horas de Shackleton Rim.

**Estado: OK.**

La interfaz actualizó el criterio y mostró una conclusión coherente con los valores de la simulación educativa.

### PF-009 — Identificación de empate en ventana conjunta

**Objetivo:** Comprobar que el sistema identifica correctamente resultados iguales sin seleccionar un escenario ganador.

**Configuración:**
- Escenario A: Connecting Ridge.
- Escenario B: Shackleton Rim.
- Periodo UTC: 25/11/2026 al 01/01/2027.
- Margen angular: 1.5°.
- Prioridad: Más tiempo con Sol y Tierra a la vez.

**Resultado esperado:** Cuando ambos escenarios tienen el mismo valor de visibilidad conjunta, la aplicación debe mostrar un empate y explicar que no existe diferencia bajo el criterio seleccionado.

**Resultado observado:**

| Escenario | Visibilidad conjunta |
|---|---:|
| Connecting Ridge (A) | 0 h |
| Shackleton Rim (B) | 0 h |
| Diferencia | 0 h |

La aplicación muestra el mensaje «Mismo resultado en esta prioridad» e indica que ambas regiones tienen el mismo resultado de visibilidad conjunta.

**Estado: OK.**

La comparación identifica correctamente el empate y no declara un ganador universal.

### Conclusión de las pruebas de comparación

Las pruebas PF-007, PF-008 y PF-009 permiten comprobar que LUNAVIA presenta resultados distintos según la prioridad seleccionada.

La aplicación calcula las diferencias mostradas entre ambos escenarios y reconoce los empates cuando las métricas coinciden.

Estos resultados verifican el comportamiento funcional de la interfaz con datos simulados. La exactitud científica de las posiciones del Sol y la Tierra deberá comprobarse posteriormente mediante efemérides reales de JPL Horizons.