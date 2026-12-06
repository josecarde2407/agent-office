# AO-008.2 — SQLite y migraciones

## Alcance
Base main 5370838: test:domain PASS y build PASS confirmados por usuario; dominio compartido reutilizado como contrato. Se añade exclusivamente infraestructura de almacenamiento local y pruebas. No se cambia frontend, motor 3D, LocalStorage ni reglas de dominio. No se instala Fastify ni se añaden dependencias.

## Search First y decisión
Node 22.23.5 dispone de node:sqlite (API desde 22.5, sin flag desde 22.13, todavía experimental en Node 22). DatabaseSync ofrece prepared statements, transacciones SQL, FK y timeout desde 22.16. Referencia oficial de la misma línea: https://nodejs.org/download/release/v22.23.0/docs/api/sqlite.html . Se utiliza .mjs para evitar introducir tipos Node o compilador adicional. La API es síncrona; se evalúa su impacto cuando exista servidor. No se añade ORM.

## Esquema
- agents: configuración declarativa; proveedores y límites de tokens, booleano 0/1.
- projects: objetivo y alcance.
- tasks: proyecto y agente opcional (NULL equivale a agentId vacío en el dominio), prioridad/estado, resultado; índice parcial de una tarea working por agente.
- executions: proyecto, QA, snapshot objetivo/alcance, fase, cantidad de tareas 1..30, índice base cero, reintentos 0..2, mensaje y marcas temporales. Solo una ejecución global no terminal, incluyendo blocked, como en la interfaz actual.
- execution_steps: posición, snapshot de tarea y responsable, estado, resultado, reintentos; referencias compuestas garantizan mismo proyecto.
- approvals: plan, QA por step e intento 0..2, cierre; decisión y fecha; unicidad por etapa o intento.
- activity_logs: eventos por proyecto, ejecución opcional, tipo, mensaje y fecha.
- schema_migrations: versión, nombre, checksum SHA-256 y fecha.

Tablas STRICT, FK RESTRICT, índices de consulta. El esquema es una base para repositorios futuros, no una máquina de estados SQL: autorización, agentes activos, límite de catálogo, validación Unicode, conteo y coherencia de steps, decisiones de transición y sincronización de retries siguen siendo responsabilidad del dominio/servicio. No hay credenciales ni migración automática de datos del navegador. No se siembra catálogo hasta AO-008.4.

## Inicialización y migraciones
Desde raíz con Node 22.23.5:
```sh
npm run test:domain
npm run test:db
npm run db:init
npm run db:init
npm run build
```
db:init crea data/agent-office.sqlite y directorio si no existe. La segunda ejecución no altera datos ni reaplica migraciones. FK activas, timeout 5 s, WAL en archivo y synchronous FULL. SQL de repositorio confiable; no incluir BEGIN/COMMIT ni operaciones incompatibles con transacciones. Migraciones 001_..., 002_... contiguas; se normaliza CRLF para checksums reproducibles en Windows. BEGIN IMMEDIATE protege lectura/escritura de historial y aplicación de todas las migraciones pendientes; error revierte la transacción. No editar migraciones aplicadas; agregar nueva versión. Historial incompatible, versión desconocida o checksum distinto fallan sin aplicar cambios. No borrar archivos para resolver errores de migración.

## Pruebas
Node test runner incorporado, sin dependencias: esquema y FK, idempotencia, restricciones, asignación opcional, exclusividad de tarea/ejecución, aislamiento de proyecto y QA, límites de reintentos, rollback DML, persistencia tras cerrar/reabrir, rollback DDL y versión, rechazo de checksum alterado. Bases en memoria o temporales eliminadas por las pruebas; no se toca la base real. data/ y archivos SQLite/sidecars ignorados por Git.

## Límites y aceptación
El conector GitHub no ejecuta Node. La validación local posterior comunicada por el usuario se registra a continuación; ChatGPT no ejecutó una nueva suite durante el cierre. No se inicia AO-008.3. La ejecución activa no se recupera todavía; se aborda en AO-008.5.

## Aceptación técnica — 2026-12-06
- Commit validado: `0a3c6aa182dc43be9c1467eb24cfa1ca547deb10`, base `5370838`, referencia remota coincidente.
- Node 22.23.5: `npm run test:domain` PASS; `npm run test:db` 5/5 PASS, incluida persistencia tras cerrar/reabrir, rollback y rechazo de deriva de migraciones aplicadas.
- `npm run db:init` PASS en dos ejecuciones, ambas versión 1; idempotencia del historial comprobada en la suite.
- Ocho tablas, claves foráneas habilitadas, `foreign_key_check` sin incidencias e `integrity_check: ok`.
- `npm run build` PASS. Archivos SQLite y auxiliares comprobados ignorados por Git. Copia temporal y base de prueba eliminadas; main local limpio al finalizar validación.
- Comparación Git: frontend, motor 3D, dominio, LocalStorage y package-lock.json sin cambios respecto a la base; manifiesto web idéntico; manifiesto raíz solo agrega scripts db:init y test:db. Sin nuevas dependencias.
- Advertencias no bloqueantes: API node:sqlite experimental en Node 22 y chunk 3D de 904.94 kB minificado. Coherencia y transiciones dinámicas siguen en dominio/servicio futuro. Validación focalizada, no cobertura exhaustiva; no se encontraron defectos bloqueantes. Sin CI ni revisiones formales registradas al comprobar GitHub.
- Usuario autorizó cierre por merge commit del PR #8; conservar historial y limitar cambios posteriores al commit validado a documentación. AO-008.3 no iniciado.

## Validación acumulada de main
Usuario confirmó fast-forward a f12f582, rama sincronizada y limpia antes de pruebas; test:domain PASS, test:db 5/5 PASS, db:init versión 1 en data/agent-office.sqlite y build PASS en 7.18 s (602 módulos). Advertencias conocidas: node:sqlite experimental y chunk 3D 904.94 kB minificado.
