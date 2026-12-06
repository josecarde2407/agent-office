# AO-008.5 — Persistencia y recuperación de ejecuciones

## Base y alcance
Main 1f3ee76: validación local comunicada por usuario, test:domain PASS, test:db 5/5 PASS, test:api 12/12 PASS, build PASS en 4.82 s. Search First: se reutilizaron propose, planError, startRun, tick, review, pauseRun, resumeRun, stopRun, finishRun, record, validTask y validHistory del dominio existente, repositorio de entidades y transacciones, Fastify y las tablas de AO-008.2. Sin dependencias nuevas ni cambios a fuentes del dominio, frontend, LocalStorage o migración 001. Ejecución exclusivamente simulada.

## Persistencia y aprobación
Migración 002_plan_snapshot.sql añade plan_snapshot JSON a executions, sin nuevas tablas. Conserva los datos existentes y permite NULL en filas históricas de v1, pues no es posible reconstruir el plan exacto. Una ejecución no terminal sin snapshot válido impide el arranque; no inventar evidencia ni cancelar automáticamente. Consultar una fila histórica sin snapshot devuelve error interno; no existía servicio de ejecuciones en v1. No editar 001. Se espera schemaVersion 2 y ocho tablas.

El servidor genera propuesta determinista a partir de proyecto, tareas, catálogo y revisión durable (máximos rowid de ejecuciones/actividad). El token SHA-256 identifica el estado y el plan; no es secreto, credencial ni prueba criptográfica de identidad humana. Inicio requiere approved:true y token coincidente con nueva propuesta calculada dentro de la transacción. Cambios relevantes o una ejecución posterior invalidan el token; no se reciben planes arbitrarios ni modificaciones manuales del plan. El token no implica caducidad temporal ni autenticación.

La transacción BEGIN IMMEDIATE comprende tareas, ejecución, pasos, aprobación y activity_logs asociados al execution_id. Índice único de ejecución no terminal y reglas del dominio impiden dos ejecuciones simultáneas. Bloqueo de escrituras manuales existente durante ejecución no terminal, incluso bloqueada. IDs UUID para ejecución, pasos y aprobaciones; IDs deterministas para tareas generadas. Snapshot exacto del plan original separado del estado mutable de pasos; retry del paso completado se conserva. Historial durable sin borrado. No hay resultados reales ni llamadas externas.

## Recuperación y temporizador
- running: se recupera paused, registra un evento de recuperación; conserva tarea, resultado, posición, intentos y aprobaciones. Reanudar requiere acción explícita.
- paused, review, final y blocked: permanecen en su fase; no se agenda trabajo.
- completed y cancelled: terminales, consultables por ID; no se recuperan como activos.
- Antes de recuperar o cambiar fase se verifica coherencia de snapshot, pasos, tareas y secuencia QA. Si falta evidencia, se rechaza sin avanzar. Un reinicio nunca aprueba ni ejecuta acciones retroactivas.
- Temporizador de 8 s, una tarea a la vez, reloj y contexto inyectables. El primer inicio usa tick inmediato del dominio; siguientes ticks pending -> working -> review. QA manual; máximo dos reintentos (intentos 0,1,2). Rechazo del tercero bloquea. Cancelación conserva completadas y devuelve working/review actual a pending; bloqueada conserva estado.
- Scheduler se detiene fuera de running, al cerrar o ante error de transición. Si falla una transacción del timer, estado persistido permanece intacto y no se reintenta automáticamente; resolver causa, pausar/reanudar o reiniciar. Error registrado en log de servidor. No garantía de continuidad sin intervención en ese caso.
- Una única instancia de servidor por archivo SQLite es requisito operativo y se protege con un bloqueo de escritor SQLite sobre archivo auxiliar, adquirido antes de abrir la DB operativa. Cierre cancela timer, cierra SQLite y libera exclusividad. Sin elección de líder ni soporte distribuido.

## Contratos REST (prefijo /api/v1)
| Método | Ruta | Entrada / resultado |
|---|---|---|
| POST | /projects/:id/plan | Sin body; {plan,token} |
| POST | /executions | {projectId,token,approved:true}; 201 ejecución |
| GET | /executions/active | Ejecución no terminal o null |
| GET | /executions/:id | Ejecución por ID |
| POST | /executions/:id/pause | Sin body; ejecución |
| POST | /executions/:id/resume | Sin body; ejecución |
| POST | /executions/:id/review | {stepId,attempt,approve:boolean}; ejecución |
| POST | /executions/:id/cancel | Sin body; ejecución |
| POST | /executions/:id/finish | {approved:true}; ejecución |

Ejecución contiene id, plan, phase, index, retries, message, createdAt, updatedAt, steps y approvals. QA requiere el stepId y attempt actuales, rechaza repeticiones y revisiones obsoletas. Fase inválida o propuesta obsoleta: 409. Entrada inválida: 400; recurso ausente: 404; fallo interno: 500. API loopback sin autenticación; aprobación es declaración explícita del cliente local, no identidad verificada.

## Revisión estática posterior a 01f35e2
Se cerró la separación entre lectura de fase y transición en tick/recuperación mediante una misma transacción. Se añadió revisión durable a token de propuesta, verificación de metadatos del snapshot y consistencia de tareas, aprobación explícita en servicio, verificación secuencial de QA aprobada/rechazada y contador de reintentos. Se añadieron regresiones de aprobación tras reintento y reinicio, evidencia QA ausente y persistencia del historial de migraciones. No se modificó la máquina de estados del dominio.

## Procedimiento de validación
Node 22.23.5, copia aislada, dependencias existentes. Ejecutar npm run test:domain, npm run test:db (6 grupos), npm run test:api (26 grupos), npm run build. Verificar upgrade v1 -> v2, db:init idempotente usando AO_DATABASE_PATH solo si comando lo admite; en caso contrario usar openDatabase sobre ruta temporal para no tocar data real. Confirmar FK/integrity, ocho tablas, readiness v2, snapshot inmutable, aprobación explícita, concurrencia, dos reintentos, QA obsoleta, rollback de inicio/tick/review, recuperación en todas las fases y cierre sin timers pendientes. Revisar que lockfile, 001 y frontend permanezcan intactos. Validación focalizada local aprobada; consultar evidencias de aceptación al final. AO-008.6 pendiente.

## Aceptación focalizada del commit 3723d219
Informe comunicado por usuario: Node 22.23.5, copia aislada y bases temporales; test:domain PASS, test:db 6/6 PASS, test:api 21/21 PASS, build PASS. Migración v1→v2, idempotencia, ocho tablas, FK/integridad, snapshot, aprobación, reintentos, recuperación de fases, rollback e integridad de archivos protegidos aprobados. Advertencias conocidas SQLite experimental y chunk 3D 904.94 kB. No se hizo comprobación independiente de ambos estados terminales. Se reprodujo arranque de una segunda instancia que pausaba la ejecución de la primera. Aceptación condicionada; no fusionar hasta validar corrección.

## Corrección de exclusividad local
Search First: SQLite permite un solo escritor, BEGIN IMMEDIATE adquiere ese derecho y falla si otro escritor lo posee. Se reutiliza node:sqlite, sin dependencias; no se bloquea la DB operativa durante toda la sesión. Referencias: https://www.sqlite.org/lang_transaction.html ; https://www.sqlite.org/lockingv3.html ; https://nodejs.org/download/release/latest-jod/docs/api/sqlite.html . Se descartaron archivos PID (PID reutilizable y carreras al borrar), bloqueo de puerto (no representa identidad de DB) y leases con caducidad (posible pérdida de exclusividad durante pausa del proceso).

Antes de abrir/migrar/sembrar/recuperar DB, resolver ruta real y adquirir transacción BEGIN IMMEDIATE sin espera sobre <ruta-canónica>.instance-lock.sqlite; mantener conexión sin escrituras de aplicación hasta cierre. Archivo auxiliar reservado, no se borra ni se usa como DB operativa. Su existencia no indica bloqueo activo: el SO libera locks tras cierre/terminación forzada. Una segunda instancia falla antes de tocar datos operativos; archivos distintos funcionan independientemente. Cierre de DB operativa anterior a release; fallo de inicialización libera recursos si DB cerrada correctamente. :memory: es independiente por conexión. Canonicalización de directorio/archivo, rechazo de hardlinks y alias colgantes; Windows usa reglas de nombres del sistema de archivos. No manipular, renombrar, reemplazar o eliminar DB/companion durante uso; asumir directorio local confiable, no red, no clientes antiguos ni escrituras directas que omitan el protocolo. No se promete aislamiento frente a administradores que manipulen archivos ni coordinación distribuida. Companion puede permanecer vacío y no requiere limpieza de bloqueos residuales. Ignorado por patrón *.sqlite existente.

Pruebas adicionales (5 grupos): rechazo entre procesos sin cambiar ejecución/workspace, bases independientes, terminación forzada y recuperación, fallo de arranque y duplicado mismo proceso, rutas equivalentes/hardlinks (case Windows y symlink POSIX), reinicio independiente de completed/cancelled. Las dos primeras propiedades comparten un grupo. Total API 26, DB 6. Validación en Windows aprobada según informe de aceptación del commit corregido.

## Aceptación final — 2026-12-06
- Commit validado `33521d73170b0b21c0d652cbae69702f5c49f8a7`, base `1f3ee762b532e5022415950721a2efef4655e3e9`. Informe local comunicado por usuario: Windows, Node 22.23.5, copia aislada y bases temporales.
- test:domain PASS, test:db 6/6 PASS, test:api 26/26 PASS, build PASS; suites anteriores conservadas. Sin defectos bloqueantes identificados en el alcance probado.
- Exclusividad multiproceso: segunda instancia rechazada antes de abrir DB operativa, sin pausar ni modificar ejecución del propietario; dos bases independientes funcionan simultáneamente. Cierre normal, terminación forzada y recuperación con companion residual aprobados. Fallo de inicialización libera propiedad. Rutas equivalentes, mayúsculas Windows y rechazo de hardlinks aprobados.
- Reinicio independiente conserva completed/cancelled, pasos, aprobaciones y workspace. Cancelación de temporizadores verificada; no quedaron procesos Node identificados de la prueba. Copia temporal retirada y main local limpio según informe.
- Verificación Git: lockfile y migración 001 idénticos a la base; frontend completo (incluye motor 3D y LocalStorage), fuentes del dominio y manifiestos sin cambios. Migración 002 idéntica a 3723d219. No nuevas dependencias. Advertencia de concurrencia inicial resuelta bajo protocolo de instancia única local.
- Restricciones: no eliminar, sustituir ni renombrar DB/companion abiertos; filesystem local confiable, no acceso directo ni clientes antiguos que omitan el protocolo. No coordinación distribuida; loopback no equivale a autenticación. Fallo del scheduler requiere intervención o reinicio. Advertencias no bloqueantes: node:sqlite experimental en Node 22 y chunk 3D de 904.94 kB.
- Evidencias de pruebas provienen del informe local; no se ejecutaron nuevamente durante cierre. No se registraron CI ni revisiones formales en GitHub al verificar. Usuario autorizó merge commit del PR #11; solo documentación posterior al commit aprobado. AO-008.6 no iniciado.

## Validación acumulada de main
Usuario confirmó fast-forward a 233803b, árbol limpio, main/origin/main coincidentes, test:domain PASS, test:db 6/6 PASS (338.1453 ms), test:api 26/26 PASS (6290.4742 ms), build PASS 4.80 s (602 módulos). Advertencias conocidas SQLite experimental y chunk 3D 904.94 kB no bloqueantes.
