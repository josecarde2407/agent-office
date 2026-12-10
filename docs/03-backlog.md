# Backlog inicial

| ID | Fase | Resultado | Criterio de aceptación | Estado |
|---|---|---|---|---|
| AO-001 | 0 | Documentación inicial | Definiciones y decisiones registradas | Propuesto/completado en documentación |
| AO-002 | 1 | Repositorio y base React | Arranque local, build sin errores | Completado (8ed24d4) |
| AO-003 | 1 | Escena low-poly | Cinco escritorios y personajes visibles, cámara operativa | Completado (8/8 pruebas aprobadas) |
| AO-004 | 1 | Interacción y estados | Selección de agente, panel de información, estado y movimiento simulado | Completado (11/11 pruebas aprobadas) |
| AO-005 | 2 | Gestión de agentes | Alta, edición, desactivación y configuración de roles | Completado; build aislado aprobado; aceptación 14/14; PR #3 integrado |
| AO-006 | 2 | Proyectos y tareas | Crear proyecto, asignar tarea y consultar historial | Completado; build aislado y aceptación consolidada aprobados; PR #4 integrado |
| AO-007 | 3 | Orquestación simulada | Plan aprobado, ejecución secuencial, revisión QA y cierre con límites | Completado; build aislado, dominio y aceptación acumulada aprobados; PR #5 integrado |
| AO-007.1 | 3 | Experiencia y movimientos 3D | Flujo integrado, navegación, movimientos sincronizados, QA y cierre | Completado; PR #6 integrado |
| AO-008 | 4 | Backend y persistencia local | Reinicio conserva datos; validación de entradas | En curso; AO-008.1 a AO-008.5 aprobados |
| AO-008.1 | 4 | Dominio compartido | Reglas independientes del navegador y regresiones deterministas | Completado; test:domain y build PASS, regresión focalizada aprobada (PR #7) |
| AO-008.2 | 4 | SQLite y migraciones | Esquema y migraciones versionadas | Completado; test:db 5/5, integridad e inicialización aprobadas (PR #8) |
| AO-008.3 | 4 | Fastify y API REST | Servicio local y contratos HTTP | Completado; lockfile publicado, test:api 6/6 y HTTP 200 aprobados (PR #9) |
| AO-008.4 | 4 | Persistencia de entidades | Repositorios y servicios de agentes, proyectos y tareas | Completado; test:api 12/12, persistencia y rollback aprobados (PR #10) |
| AO-008.5 | 4 | Recuperación de ejecuciones | Persistencia y recuperación del orquestador | Completado; test:db 6/6, test:api 26/26, recuperación y exclusividad multiproceso aprobadas (PR #11) |
| AO-008.6 | 4 | Integración frontend y pruebas | Frontend conectado al backend persistente y flujo integrado validado | En curso: bloque 1 aprobado 7/7 visual y 7/7 web API; bloque 2 funcional 13/13 (regresión técnica pendiente de evidencia); bloque 3 funcional 15/15; bloque 4 funcional 16/16; bloque 5 aprobado funcional 13/13 y API 30/30 en b756e7a; bloque 6 auditoría y correcciones publicadas, validación final pendiente |
| AO-009 | 4 | Integración Ollama | Ejecutar tarea real local y registrar resultado/error/uso disponible | Pendiente |
| AO-010 | 5 | Proveedores y permisos | Adaptadores configurables, APIs de pago desactivadas por defecto | Pendiente |
| AO-011 | 5 | Pruebas y publicación | Demo pública aislada, README y pruebas de flujo principal | Pendiente |

Siguiente tarea: validar SHA final de AO-008.6 y revisar PR borrador; no fusionar sin aceptación. Fase de simulación aceptada hasta AO-007.1. Sin consumo de IA ni base de datos externa.
