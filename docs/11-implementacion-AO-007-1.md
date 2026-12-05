# AO-007.1 — Experiencia y flujo integrado

## Motivación
El usuario confirmó las cinco pruebas consolidadas de AO-006 y reutilización/asignación en AO-007, pero reportó confusión entre aprobación, ejecución del proyecto y demo de oficina. No se confirmó un fallo de temporizador en navegador.

## Solución
Menú Inicio, Oficina 3D, Proyectos, Agentes y Configuración. Centro de control con indicadores y acceso a aprobaciones. Proyectos comparte selección entre objetivo, plan, ejecución, Kanban e historial. Crear/editar objetivo en tablero; guardar y pasar a planificación; generar plan, revisar responsables y pulsar Aprobar e iniciar ejecución. Se valida nuevamente, persiste el plan y llama al primer tick en el mismo evento: primera tarea pasa a working inmediatamente si es válida. Temporizador en App; navegación no cancela ejecución. Oficina y tarea activa visibles en Proyectos; revisión QA muestra resultado ficticio y controles. Avance aumenta con aprobación QA; cierre humano, pausa, reintentos y cancelación se conservan. Demo independiente dentro de herramientas de prueba de Oficina 3D.

## Casos de validación local
1. Build con Node 22.23.5.
2. Crear proyecto, guardar objetivo, generar plan del mismo proyecto (sin selección duplicada).
3. Aprobar e iniciar: primera tarea working inmediatamente, personaje y mensaje visibles sin pulsar demo.
4. Esperar transición a review; aprobar QA, comprobar avance y siguiente tarea.
5. Navegar a Inicio/Agentes/Configuración durante ejecución y regresar; temporizador no se interrumpe, aprobación visible.
6. Pausar, continuar, rechazar tres veces, cancelar y cerrar; preservar resultados e historial.
7. Verificar formularios, restricciones de edición, selección entre proyectos y recarga de datos.
8. Verificar demo independiente, WebGL y diseño móvil.

## Límites
No hay IA real ni nuevos paquetes. Configuración es informativa y enlaza al catálogo. El controlador permanece en memoria y no se recupera tras recargar (AO-008). Revisión estática confirma llamada inmediata a tick; evidencia posterior de build y navegador registrada abajo.

## Mejora de movimiento 3D
Incidencia inicial: el usuario no observó desplazamientos. Causa estática: anteriormente solo coordinating tenía destino distinto al escritorio y el orquestador no emitía ese estado durante planificación. Ahora disponible/desconectado se ubican en espera; coordinando en reuniones; trabajando/bloqueado en escritorio; aprobación y responsable QA en zona de revisión. El coordinador participa mientras se presenta el plan y durante aprobación final, si no tiene otra tarea activa prioritaria. Pausa congela el avatar de la tarea activa. Se usan rutas por pasillo lateral, posiciones separadas por índice, animación existente y render bajo demanda. Intervalo simulado ampliado a 8 segundos por tick; primera tarea sigue iniciando inmediatamente. No es navegación física con detección de colisiones. Validar en WebGL: planificación, aprobación, llegada al escritorio, QA, pausa, reanudación, cierre, cancelación, demo independiente, equipos de 5 y 24, encuadre móvil. Los tiempos son nominales; no se espera confirmación física de llegada para avanzar el dominio. Build y aceptación visual posteriormente aprobados.

## Cierre de aceptación
Codex: build Node 22.23.5 en 2f8f45d, navegación de cinco módulos, selección compartida con dos proyectos, primer tick inmediato, continuidad al navegar, QA, 33% (1/3), cancelación y recarga con persistencia. WebGL y móvil no verificados en esa sesión. Usuario: movimientos 3D 10/10 sin observaciones (zonas, espera, coordinador, responsable, QA, pausa, reanudación, retorno, Kanban, demo independiente). Cierre 5/5 sin observaciones: build 7d585d6, dos reintentos y bloqueo al tercero, cierre final, adaptación a resoluciones y navegación intuitiva. Sin CI registrado. No se afirmó prueba individual de equipos de 24 en esta revisión. Ver acta de cierre.
