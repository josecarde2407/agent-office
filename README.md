# Agent Office

Oficina virtual de agentes IA semiautónomos. Proyecto personal y de portafolio.

## Inicio local

Requisitos: Node.js 22 y npm.

```sh
npm install
npm run dev
```

Abrir la URL local que imprime Vite. Para compilar: `npm run build`.

## Alcance actual

AO-002: estructura npm workspaces, React, TypeScript y Vite; pantalla inicial con cinco agentes seleccionables. Todos los estados son simulados. En AO-002 no había backend, persistencia ni llamadas IA. AO-003 incorpora una oficina low-poly con Three.js, React Three Fiber y Drei, cámara ortográfica, cinco estaciones, sala de reuniones y selección sincronizada. Compilación y ocho criterios de aceptación de AO-003 aprobados localmente.

Documentación en `docs/`. No se requieren credenciales ni APIs de pago.

Repositorio: `josecarde2407/agent-office`.

## AO-004 — Actividad simulada

Seis estados por agente, selección sincronizada, cambio manual, simulación finita con pausa/reanudación/reinicio e historial local en memoria. Movimiento hacia reuniones y regreso, animación de trabajo y señal visual de estado. Validado localmente (11/11 pruebas aprobadas); no utiliza proveedores IA ni nuevas dependencias.

## AO-005 — Gestión de agentes

Alta, edición, desactivación y reactivación; color, descripción, instrucciones, proveedor, modelo y límite de tokens configurables. Catálogo versionado en LocalStorage (sin credenciales). Oficina ampliable hasta 24 agentes; solo los activos aparecen en la escena. Los cambios de catálogo reinician la simulación y su historial. La secuencia automática conserva los agentes iniciales activos; los nuevos se prueban con el selector manual. Sin conexiones reales a IA ni nuevas dependencias. Aceptación funcional 14/14 sin observaciones; build aislado aprobado en ac7a94c; PR #3 integrado.

## AO-006 — Proyectos y tareas

Crear y editar proyectos y tareas, asignar agentes activos, prioridades, Kanban de cinco estados, avance por tareas completadas, historial y LocalStorage. Las tareas actualizan el estado de la oficina, sin ejecución real. Build aislado y aceptación consolidada aprobados; PR #4 integrado.

## AO-007 — Orquestador simulado

Generar plan de un proyecto, revisar responsables, aprobar, ejecutar, revisar cada resultado ficticio y aprobar cierre. Controles de pausa, continuación y cancelación. Hasta 30 tareas y dos reintentos por tarea. Actualiza Kanban, avance, historial y oficina mediante el mismo Workspace. La demo de oficina es independiente. Sin IA real, sin nuevas dependencias. El controlador no sobrevive a una recarga; las tareas e historial sí. Build aislado, pruebas de dominio y aceptación acumulada aprobados; PR #5 integrado.

## AO-007.1 — Flujo integrado

Navegación por módulos, centro de control, selección compartida de proyecto, objetivo → plan → aprobar e iniciar → QA → cierre, oficina y Kanban sincronizados. Demo independiente en Oficina 3D. Ver [implementación y pruebas](docs/11-implementacion-AO-007-1.md). Aceptación funcional y visual aprobada, build aprobado en 7d585d6. Consultar [acta de aceptación](docs/12-cierre-fase-simulacion.md). AO-008 en curso.

## AO-008.1 — Dominio compartido

Reglas de negocio extraídas a `packages/domain/src`, adaptadores web compatibles y pruebas deterministas sin nuevas dependencias. Ejecutar `npm run test:domain` y `npm run build` desde la raíz. Ver [documentación](docs/13-implementacion-AO-008-1.md). Validación técnica aprobada en d2e81ab: test:domain y build PASS con Node 22.23.5; regresión focalizada de navegador aprobada. PR #7 integrado. SQLite corresponde a AO-008.2; Fastify sigue pendiente.

## AO-008.2 — SQLite y migraciones

Con Node 22.23.5: `npm run test:db` (pruebas aisladas) y `npm run db:init` (crea/actualiza `data/agent-office.sqlite`). No se conecta aún el frontend. Ver [implementación](docs/14-implementacion-AO-008-2.md). Validación técnica aprobada en 0a3c6aa con Node 22.23.5: test:domain PASS, test:db 5/5 PASS, db:init idempotente versión 1, ocho tablas e integridad correctas, build PASS. PR #8 integrado. Fastify corresponde a AO-008.3.

## AO-008.3 — API REST local

Servidor Fastify en `apps/api`, host 127.0.0.1, puerto 3001 por defecto. Diagnóstico `/api/v1/health`, `/api/v1/ready`, `/api/v1/info`. Ver [documentación](docs/15-implementacion-AO-008-3.md). Lockfile publicado y npm ci aprobado. Con Node 22.23.5: test:domain PASS, test:db 5/5 PASS, test:api 6/6 PASS, build PASS y tres endpoints HTTP 200 en loopback. Ejecutar `npm ci` y `npm run api:start` desde la raíz. PR #9 integrado (commit validado c3acf22). Los servicios CRUD sin eliminación corresponden a AO-008.4; el frontend sigue sin conexión al backend.

## AO-008.4 — Persistencia de entidades

API local para agentes, proyectos, tareas, historial y workspace. Seed inicial de cinco agentes al iniciar API; `npm run api:start` y `npm run test:api` compilan el dominio con TypeScript existente. Sin dependencias nuevas. Consultar [documentación](docs/16-implementacion-AO-008-4.md). Validación focalizada aprobada en f7e2476: test:domain PASS, test:db 5/5 PASS, test:api 12/12 PASS, build PASS; hooks, escucha loopback, catálogo idempotente, persistencia, asignación, desactivación y rollback aprobados. PR #10 integrado. Frontend conserva LocalStorage; recuperación de ejecuciones corresponde a AO-008.5.

## AO-008.5 — Recuperación de ejecuciones

API local para planificación, aprobación y ejecución simulada persistente. Migración 002 conserva snapshot del plan; running se recupera pausado. Exclusividad de instancia por DB mediante companion SQLite; no borrar ni renombrar archivos durante uso. Frontend permanece independiente. Ver [contratos y validación](docs/17-implementacion-AO-008-5.md). Validación focalizada en Windows con Node 22.23.5 aprobada en 33521d7: test:domain PASS, test:db 6/6 PASS, test:api 26/26 PASS, build PASS; exclusividad multiproceso y recuperación terminal aprobadas. PR #11 autorizado para cierre. AO-008.6 no iniciado.
