# AO-008.4 — Persistencia de entidades

## Alcance y base
Main f4c4d54: usuario confirmó test:domain PASS, test:db 5/5 PASS, test:api 6/6 PASS y build PASS en 6.39 s. Search First: reutilizar contratos de packages/domain, migración 001 y fábrica Fastify existente. Sin modificar frontend, motor 3D, LocalStorage, dominio fuente ni esquema SQLite. No CRUD de ejecuciones, recuperación ni integración frontend.

## Implementación
- packages/domain/tsconfig.runtime.json: compila exclusivamente src a .domain-runtime (CommonJS); hooks prestart/pretest del API, usando TypeScript ya instalado. El código generado no se versiona. Ejecutar mediante scripts npm, con devDependencies instaladas.
- packages/persistence/src/entities.mjs: repositorio de consultas parametrizadas, mapeo snake_case/camelCase, active booleano y agent_id NULL <-> agentId vacío. BEGIN IMMEDIATE para transacciones síncronas.
- apps/api/src/entity-service.mjs: validadores del dominio, catálogo máximo 24, seed inicial solo si catálogo vacío, no sobrescribir agentes editados/inactivos. IDs UUID de servidor. Reglas de asignación y bloqueo por desactivación reutilizadas. Mutaciones e historial en una transacción; no borrar registros. Escrituras bloqueadas si existe ejecución no terminal; no crear ni recuperar ejecuciones aquí.
- apps/api/src/entity-routes.mjs: JSON Schema, POST 201, GET/PATCH 200; 400 datos inválidos, 404 inexistente, 409 conflicto de negocio, 500 error interno sin detalles. Sin DELETE. Identificadores y projectId inmutables. Límite de cuerpo 64 KiB.

## Contratos (prefijo /api/v1)
| Método | Ruta | Respuesta |
|---|---|---|
| GET / POST | /agents | catálogo / agente creado |
| GET / PATCH | /agents/:id | agente |
| GET / POST | /projects | proyectos / proyecto creado |
| GET / PATCH | /projects/:id | proyecto |
| GET / POST | /projects/:id/tasks | tareas del proyecto / tarea creada |
| GET / PATCH | /tasks/:id | tarea |
| GET | /projects/:id/history | historial reciente del proyecto |
| GET | /workspace | {agents,projects,tasks,history} |

POST agente requiere name, role, color; restantes campos usan defaultConfig. POST proyecto requiere name, objective; scope opcional. POST tarea requiere title; description, agentId, priority, status, result opcionales. PATCH requiere uno o más campos editables. Sin campos adicionales. Agente sin asignar se representa con agentId vacío. Prioridades low/medium/high; estados pending/working/review/done/blocked; active booleano. Los campos se devuelven en formato del dominio. No aceptar IDs del cliente.

Historial de proyecto y tarea, incluyendo bloqueo por desactivación, persistido en activity_logs. Consulta hasta 500 entradas recientes (global o por proyecto), sin truncar base. El esquema v1 exige project_id; no se crean eventos globales de catálogo sin proyecto. Se conserva el historial de asignación a inactivos, pero no se permite iniciar con responsable inactivo ni asignarlo de nuevo. La API sigue siendo local, sin autenticación ni CORS; no exponer a terceros.

## Validación
Desde raíz con Node 22.23.5 y dependencias existentes:
```sh
npm run test:domain
npm run test:db
npm run test:api
npm run build
npm run api:start
```
test:api incorpora seis grupos nuevos, además de seis existentes: seed/CRUD de agentes/límite, proyectos y tareas/aislamiento/historial, conflictos/desactivación, rollback forzado mediante trigger, persistencia tras reiniciar y bloqueo por ejecución activa. Pruebas usan memoria o directorios temporales. No tocar DB real para validar. Verificar que lockfile, migración 001 y fuentes del frontend/dominio no cambian. Sin dependencias nuevas; se requiere compilador existente (no instalación production-only para arrancar).
Validación local focalizada aprobada; evidencias registradas a continuación. No se inicia AO-008.5.

## Aceptación técnica — 2026-12-06
- Commit validado `f7e24765d7e3bcf841d926e9b5a85ea682d5a6a2`, base `f4c4d54`; rama remota coincidente. Validación comunicada por usuario en copia aislada y bases temporales, con Node 22.23.5 como entorno objetivo.
- `test:domain` PASS, `test:db` 5/5 PASS, `test:api` 12/12 grupos PASS y `build` PASS.
- Solicitudes inyectadas verificaron agentes, proyectos, tareas, historial y workspace, referencias, conflictos de asignación, bloqueo por desactivación, rollback transaccional y persistencia tras reinicio. Hooks prestart/pretest compilaron dominio. API arrancó en loopback y devolvió cinco agentes iniciales; reinicio no sobrescribe catálogo editado.
- Comparación Git contra base: package-lock.json, migración 001, frontend completo (incluido motor 3D y LocalStorage) y fuentes del dominio intactos. Manifiesto API solo agrega hooks prestart/pretest, sin nuevas dependencias.
- Advertencias no bloqueantes: node:sqlite experimental en Node 22 y chunk 3D de 904.94 kB. No se identificaron defectos bloqueantes en el alcance probado. API detenida, copia temporal retirada y main local limpio según informe de aceptación.
- Validación focalizada, no exhaustiva. Sin CI ni revisiones formales registradas en GitHub al verificar. No se ejecutaron pruebas nuevas durante cierre; evidencia proviene de validación local.
- Usuario autorizó cierre por merge commit del PR #10; cambios posteriores al commit validado exclusivamente documentales. AO-008.5 no iniciado.

## Validación acumulada de main
Usuario confirmó fast-forward a 1f3ee76, árbol limpio, test:domain PASS, test:db 5/5 PASS, test:api 12/12 PASS y build PASS en 4.82 s (602 módulos). Advertencias conocidas no bloqueantes.
