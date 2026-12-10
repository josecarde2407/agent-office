# Registro de decisiones

Fecha: 2026-12-04.

| ID | Decisión | Motivo | Estado |
|---|---|---|---|
| ADR-001 | Oficina 3D low-poly | Estética Roblox, bajo coste gráfico | Dirección aprobada; implementación propuesta |
| ADR-002 | Semiautonomía con aprobación humana | Control de alcance y efectos | Aprobado |
| ADR-003 | Adaptadores multiproveedor | Evitar dependencia de una API | Aprobado como requisito |
| ADR-004 | Demo simulada + Ollama local | Presupuesto inicial cero y portafolio público | Propuesto |
| ADR-005 | React/TypeScript/R3F + Node/Fastify | Separar interfaz y motor | Propuesto |
| ADR-006 | SQLite primero; Supabase posterior | Reducir dependencias iniciales | Propuesto |
| ADR-007 | Estado de dominio independiente de animación | Fiabilidad y testabilidad | Propuesto |
| ADR-008 | Search First, límites y detención | Evitar consumo y trabajo innecesario | Propuesto |
| ADR-009 | Español inicial, licencia MIT | Facilidad de uso y portafolio | Pendiente de aprobación |
| ADR-010 | Demo personal sin datos reales | Seguridad y coste | Propuesto |

Pendiente: verificar hardware para Ollama, versiones de dependencias, permisos de GitHub y licencia. No hay infraestructura desplegada.

## AO-003 — Decisiones de implementación

- ADR-011: reutilizar React 19 y agentes existentes; R3F 9 y Drei 10 para Canvas, etiquetas y cámara. Referencias: https://r3f.docs.pmnd.rs/ y https://drei.docs.pmnd.rs/.
- ADR-012: geometrías primitivas, sin texturas ni modelos externos, renderizado bajo demanda, DPR limitado y sin sombras dinámicas.
- ADR-013: selección compartida entre escena y lista accesible; carga diferida de la escena y alternativa si WebGL falla.
- Permisos de GitHub verificados en la cuenta personal; escritura confirmada mediante rama y commits. Validación de dependencias y rendimiento en navegador pendiente.

## AO-004
- ADR-014: estados de dominio independientes de Three.js; reutilizar React useState/useEffect y R3F useFrame, sin nuevas dependencias.
- ADR-015: simulación determinista finita de 16 eventos, intervalo de siete segundos, pausa y reinicio; historial máximo de 40 eventos en memoria. Sin llamadas IA.
- ADR-016: rutas de puntos predefinidos y animación de extremidades; render bajo demanda con invalidación durante actividad. Sin motor físico ni detección de colisiones; validar trayectorias visualmente.
- AO-003 aceptado por el usuario (8/8), build exitoso y lockfile confirmado; squash merge c89d056.

## AO-005
- ADR-017: catálogo versionado en LocalStorage, validación de estructura y aviso ante fallos de lectura/escritura. Sin credenciales ni persistencia de ejecuciones.
- ADR-018: máximo inicial de 24 agentes; estaciones en filas de tres, sala de reuniones al fondo y cámara adaptada. Solo agentes activos ocupan escritorios.
- ADR-019: proveedor, modelo, instrucciones y tokens declarativos, sin ejecutar IA. Desactivación reversible; no eliminación definitiva. Cambios de catálogo reinician simulación e historial.
- AO-004 aprobado 11/11 sin observaciones; squash merge 2070e0d.

- ADR-020: bloquear el cambio de selección durante la edición para evitar pérdida silenciosa del formulario; mostrar capacidad del catálogo. La simulación automática conserva la secuencia original filtrada por agentes iniciales activos; agentes nuevos disponibles para pruebas manuales.

## AO-006
- ADR-021: proyectos y tareas en almacenamiento local separado, con validación de referencias y hasta 500 eventos de historial. Reutilizar catálogo y estados de agentes; sin nuevas dependencias.
- ADR-022: cinco estados de tarea, tres prioridades y progreso por proporción de tareas completadas. Máximo una tarea en progreso por agente entre proyectos; sin ejecución IA.
- ADR-023: tarea en progreso, revisión o bloqueo determina estado visual con prioridad sobre estado manual; desactivar responsable de tarea en progreso la bloquea. La demo anterior se deshabilita durante tareas activas; cambios de tarea reinician demo. No se ejecutan modelos.
- Rama AO-006 basada temporalmente en AO-005 aceptado funcionalmente, cuyo cierre técnico espera evidencia de build. PR apilado contra AO-005; retarget tras integración.

## AO-007
- ADR-024: planificación determinista por plantillas y coincidencia de especialidades; reutilizar tareas existentes no completadas y asignaciones activas. No simular investigación como evidencia real ni invocar herramientas externas.
- ADR-025: aprobación explícita del plan, ejecución secuencial de hasta 30 tareas, dos reintentos máximos por tarea y revisión humana de resultados simulados. Aprobación final obligatoria antes de cerrar; detener al alcanzar límite o estado inesperado.
- ADR-026: reutilizar Workspace, Kanban y LocalStorage de AO-006 como fuente de verdad; bloqueo de ediciones y demo durante ejecución, pausa, revisión o bloqueo. Cancelación conserva tareas completadas y devuelve la tarea en trabajo/revisión a pendiente. Estado del controlador solo en memoria; recargar no reanuda automáticamente.
- PR apilado sobre AO-006 hasta cerrar PR #3 y #4; sin dependencias nuevas.

- ADR-027 (AO-007): validar conflictos de aprobación por proyecto y agentes reservados, incluyendo QA, en lugar de bloquear globalmente por actividad ajena. Mostrar motivo y permitir elegir QA activo sin omitir aprobación humana.

## AO-007.1
- ADR-028: navegación local por cinco módulos; mantener el estado de proyecto seleccionado en App y reutilizar ProjectBoard y OrchestratorPanel. El motor 3D se conserva. No se añaden dependencias ni rutas externas.
- ADR-029: aprobación explícita mediante una sola acción que valida el plan, lo guarda e invoca el primer tick inmediatamente. El temporizador reside en App, no en la vista. El proyecto, Kanban, oficina y QA comparten Workspace; demo independiente solo en Oficina 3D.
- ADR-030: conservar formularios montados al navegar; bloquear inicio mientras existan borradores de edición. Controlador de ejecución sigue en memoria; recuperación tras recarga se mantiene para AO-008.

- ADR-031 (AO-007.1): destinos físicos derivados del estado y rol QA; zonas de espera/reuniones/revisión y escritorio, rutas por pasillos, pausa visual del responsable activo. Planificación y cierre se representan con coordinador disponible. Intervalo de simulación 8 s; animación no controla transiciones de negocio. Sin nuevas dependencias ni cambios de persistencia. Validación WebGL posterior aprobada por el usuario (10/10).

- ADR-032: cierre de fase simulada mediante merge commits secuenciales, retarget de ramas apiladas hacia main y conservación de commits originales. Evidencias de compilación aislada/local y aceptación funcional documentadas; no equivalen a CI. AO-008 no iniciado.

## AO-008.1
- ADR-033: extraer módulos TypeScript a packages/domain/src; conservar adaptadores web y las claves de LocalStorage. El dominio no importa React, DOM ni almacenamiento. Reloj e IDs se inyectan mediante DomainContext. No añadir workspace npm ni dependencias en esta fase: imports relativos y compilador existente.
- ADR-034: centralizar validaciones y transiciones (inicio explícito, tick, QA, pausa, reanudación, cancelación y cierre) sin mover todavía el temporizador ni persistir Run. El intervalo de 8 s permanece en el adaptador web. La autorización de usuario y la exclusión de ejecuciones simultáneas siguen en la interfaz hasta el backend.
- ADR-035: pruebas deterministas con TypeScript existente y Node; sin framework nuevo. Validación técnica posterior aprobada: test:domain y build PASS, Node 22.23.5, y regresión focalizada en navegador (d2e81ab). SQLite y Fastify fuera de alcance.

- ADR-036: conservar `npm run test:domain` como regresión requerida en siguientes entregas. Cierre AO-008.1 por merge commit del PR #7 con código idéntico al commit validado; solo documentación posterior. Advertencia de chunk 3D no bloqueante; recuperación activa sigue en AO-008.5. Sin CI registrado; AO-008.2 no iniciado.

## AO-008.2
- ADR-037: node:sqlite DatabaseSync en Node 22.23.5; API disponible sin flag desde 22.13 y aún experimental en Node 22. Referencia oficial https://nodejs.org/download/release/v22.23.0/docs/api/sqlite.html. Módulos ESM .mjs exclusivamente servidor, sin dependencias ni cambios de lockfile. Evaluar latencia síncrona antes de despliegue concurrente.
- ADR-038: SQL STRICT, FK activas, transacción BEGIN IMMEDIATE para migraciones, historial versionado con SHA-256 (normalización CRLF), rechazo de deriva, WAL y synchronous FULL en archivo. Migraciones SQL confiables del repositorio, sin control de transacción interno. Sin borrado automático ni importación del navegador.
- ADR-039: esquema refleja entidades existentes; snapshots de plan en executions/execution_steps, aprobaciones por intento 0..2, exclusividad global de ejecución no terminal y de tarea working por agente. Referencias compuestas evitan cruces de proyectos. Reglas dinámicas (agente activo, autorización, consistencia de contador/steps y máximo de catálogo) permanecen en dominio/servicio futuro. SQLite no es todavía fuente de verdad del frontend.

- ADR-040: cierre AO-008.2 por merge commit del PR #8 tras validación focalizada de 0a3c6aa con Node 22.23.5 (test:domain, test:db 5/5, db:init dos veces versión 1, ocho tablas, FK sin incidencias, integrity_check ok, build PASS). Mantener test:domain y test:db como regresiones requeridas. Advertencias de node:sqlite experimental y chunk 3D de 904.94 kB no bloqueantes. Sin CI registrado ni cambios funcionales posteriores; AO-008.3 no iniciado.

## AO-008.3
- ADR-041: Fastify 5.12.8 fijado como única dependencia directa nueva; Node 22.23.5 objetivo, JSON Schema nativo, Node test runner e inject. Referencias https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/ y https://fastify.dev/docs/latest/Guides/Testing/ . Workspace apps/api con .mjs; sin ORM, Zod ni CORS.
- ADR-042: escucha explícita en 127.0.0.1 o ::1 exclusivamente; configuración AO_API_HOST, AO_API_PORT y AO_DATABASE_PATH validada. Diagnóstico sin rutas de archivos ni secretos, error normalizado, trustProxy false. Loopback no equivale a autenticación; no exponer remotamente.
- ADR-043: reutilizar openDatabase/migraciones al iniciar, cerrar conexión mediante onClose, SIGINT/SIGTERM y error de escucha. Health independiente de DB; ready verifica FK y versiones/checksums, no ejecuta comprobación completa de integridad en cada request. Sin CRUD ni ejecución persistente.
- ADR-044: bloqueo de red EAI_AGAIN al acceder registry.npmjs.org impide generar lockfile npm. No fabricar lockfile ni fusionar. Completar npm install --package-lock-only --ignore-scripts, revisar diff y validar npm ci antes de cierre. La rama borrador no es todavía reproducible por npm ci.

- ADR-045: bloqueo ADR-044 resuelto con generación local de lockfile, npm ci aprobado y publicación de c3acf22 tras autenticación HTTPS. Cierre AO-008.3 por merge commit del PR #9, conservando versión validada y solo documentación posterior. Mantener test:domain, test:db y test:api como regresiones requeridas. HTTP real health/ready/info 200, loopback y cierre SQLite aprobados. npm reportó cero vulnerabilidades durante la validación; no implica ausencia futura de riesgos. Advertencias conocidas no bloqueantes; sin CI registrado. AO-008.4 no iniciado.

## AO-008.4
- ADR-046: compilar dominio existente a .domain-runtime mediante tsconfig.runtime.json y hooks prestart/pretest del workspace api; CommonJS interoperable con ESM, sin dependencias ni cambios de lockfile. Directorio generado ignorado.
- ADR-047: repositorio SQLite parametrizado separado del servicio; seed de cinco agentes solo si catálogo vacío, IDs generados en servidor, campos id/projectId inmutables, desactivación reversible, sin DELETE. Reutilizar isAgent, validProject, validTask, taskAssignmentError, blockInactiveAssignments y record. Transacciones BEGIN IMMEDIATE para mutaciones e historial, bloqueo global de escrituras si existe ejecución no terminal. No cambiar migración aplicada.
- ADR-048: contratos JSON Schema y errores 400/404/409; workspace con agents/projects/tasks/history, historial consultable hasta 500 entradas recientes por consulta, registros completos conservados en SQLite. Historial de proyecto/tarea y bloqueo por desactivación; no existe log global de cambios de catálogo en esquema v1. Cuerpo HTTP hasta 64 KiB para campos largos. Sin conexión frontend ni recuperación de ejecución.

- ADR-049: cierre AO-008.4 por merge commit del PR #10 tras aceptación focalizada de f7e2476: test:domain PASS, test:db 5/5, test:api 12/12, build PASS; hooks, loopback, catálogo idempotente, persistencia tras reinicio, conflictos, desactivación y rollback aprobados. Mantener regresiones acumuladas; lockfile, migración 001, frontend y fuentes del dominio intactos. Advertencias SQLite experimental y chunk 3D 904.94 kB no bloqueantes. Sin CI registrado ni nuevas dependencias; AO-008.5 no iniciado.

## AO-008.5
- ADR-050: reutilizar dominio compilado, repositorios y transacciones BEGIN IMMEDIATE; propuesta determinista con digest SHA-256 del estado y revisión durable. Aprobación explícita, no autenticación. Snapshot exacto de plan en migración 002; 001 intacta.
- ADR-051: recuperación conservadora; running pasa a paused, QA/final/blocked/paused intactos. Rechazar inicio si ejecución no terminal carece de snapshot o evidencia coherente. No reconstruir aprobaciones ausentes. Una instancia local por DB; sin coordinación distribuida.
- ADR-052: scheduler único de 8 s con reloj inyectable, cancelar al cerrar y al salir de running. Fallo transaccional detiene scheduler; operador puede pausar/reanudar tras resolver causa. QA requiere stepId/attempt; dos reintentos máximos. Cierre requiere aprobación explícita. Sin IA real ni integración web.

- ADR-053: validación de 3723d219 aprobó 6/6 DB y 21/21 API, dominio y build; detectó segunda instancia que recupera running indebidamente. Corregir con transacción de escritor SQLite en companion persistente, ruta canónica, adquisición previa a apertura operativa y release posterior a cierre. Sin PID/leases/unlink ni dependencias. Una instancia local por DB; no manipular archivos abiertos. Referencias SQLite lang_transaction/lockingv3 y Node 22 sqlite. Validación de corrección pendiente (26 grupos API previstos).

- ADR-054: cierre AO-008.5 por merge commit del PR #11 tras aceptación focalizada de 33521d7 en Windows/Node 22.23.5: test:domain PASS, test:db 6/6, test:api 26/26, build PASS. Concurrencia inicial resuelta: exclusividad multiproceso, bases independientes, liberación normal/forzada, alias, hardlinks y reinicio terminal aprobados; no procesos Node de prueba identificados tras cierre. Mantener restricciones ADR-053 (no manipular DB/companion abiertos; sin coordinación distribuida). Lockfile, migración 001, frontend y dominio intactos frente a 1f3ee76; migración 002 intacta frente a 3723d219. Advertencias SQLite experimental y chunk 3D no bloqueantes. Sin CI registrado ni dependencias nuevas. AO-008.6 no iniciado.

## AO-008.6
- ADR-055: main única rama permanente; una feature temporal por etapa, correcciones en su misma rama. No crear develop. Antes de eliminar, verificar PR fusionado y ausencia de trabajo pendiente; para squash comparar blobs de archivos afectados con commit integrado y verificar ancestro en main. Conservar main, ramas activas y cualquier trabajo pendiente. Auditoría 2026-12-06: 13 ramas, PR 1–11 fusionados; PR 1 y 2 squash con blobs coincidentes, PR 3–11 ahead=0. Eliminación y ajuste automático pendientes de acción autorizada en GitHub: conector sin operación de borrado de refs/configuración. No forzar refs ni borrar contenido como sustituto. Activar Automatically delete head branches cuando proceda.

- ADR-056: limpieza confirmada por usuario: 11 ramas remotas eliminadas, git fetch --prune y git branch -r conservan main y AO-008.6; Automatically delete head branches activado según confirmación. Verificación remota de dos ramas realizada.
- ADR-057: AO-008.6.1 cliente fetch tipado, URL relativa /api/v1, proxy Vite loopback fijo 127.0.0.1:3001 en dev/preview; timeout 8 s por request y abort al desmontar. Polling secuencial 2 s después de finalizar consulta; snapshot readiness/workspace/active execution no atómico, solo lectura en bloque 1. Selector explícito, demo original montada solo al seleccionarla, sin fallback automático ni cambios en claves LocalStorage. Mutaciones tipadas preparadas pero no conectadas a UI. No exponer proxy en red ni publicar backend sin autenticación.

- ADR-058: aceptación del bloque 1 en 934e454: test:web-api 7/7, dominio PASS, DB 6/6, API 26/26, build PASS 5.08 s, proxy HTTP 200 y checklist visual 7/7 confirmados por usuario. Sin CI ejecutado durante cierre del bloque.
- ADR-059: bloque 2 reutiliza AgentEditor/ProjectBoard con adaptadores explícitos, IDs del servidor, sin historial ni escrituras LocalStorage conectado. Cola de sesión serializa lectura, mutación y refresh, sin reintento automático de escrituras. Conservar borrador ante error, bloquear edición sin conexión/ejecución activa, advertir resultado incierto y reconciliar por lectura. No hay idempotencia de POST ni control optimista entre clientes. Historial de workspace limitado a 500 globales. Orquestador conectado, 3D e importación pendientes. Validación 11 grupos web API prevista.

- ADR-060: usuario confirmó aceptación funcional de c7e48e4 (13/13). Última consola disponible es 934e454; no atribuir sus 7/7 web API ni build a bloque 2. Exigir regresión acumulada en siguiente validación.
- ADR-061: bloque 3 reutiliza OrchestratorPanel, token de propuesta inmutable, acciones REST explícitas, QA por stepId/intento, sin ejecución local conectada. Cola existente para acciones/polling y refresh; controles de ejecución independientes de bloqueo de edición manual. Resultado QA desde snapshot de pasos, terminal confirmado conservado en sesión; recarga recupera solo no terminal mediante /active. Plan obsoleto descartado al fallar inicio; no editar plan ni repetir escritura automáticamente. Sin dependencias ni cambios de backend. Validación web API 15 grupos prevista; bloques 4/5/6 pendientes.

- ADR-062: aceptación funcional de ffc68ea confirmada por usuario 15/15. No se recibió consola técnica de bloques 2 o 3; la última evidencia de consola es 934e454. Regresión acumulada pendiente.
- ADR-063: bloque 4 comparte OfficeScene/SceneBoundary; proyección pura de snapshot con prioridad de paso activo, QA y pausa, agentes inactivos excluidos, desconexión congela toda escena y etiqueta offline, reconexión deriva estados nuevos. No persistir coordenadas, no introducir temporizador de negocio, no escribir LocalStorage; coordinación de propuesta es indicador visual local. Cinco pruebas nuevas (20 web API previstas). Validación visual pendiente. Bloque 5 no iniciado.

- ADR-064: usuario confirma aceptación funcional 16/16 de d18a50f. Última consola técnica disponible corresponde a 934e454; regresión acumulada pendiente.
- ADR-065: importación opt-in mediante preview y commit transaccional, token exacto, confirmación explícita, IDs deterministas por identidad local, reutilización exacta, conflictos sin overwrite, historial marcado importado, working/review a pending, no crear ejecuciones ni aprobaciones. LocalStorage solo lectura explícita; conservar demo. Límite ruta 2 MiB; sin migraciones, dependencias ni sincronización incremental. Pruebas previstas 23 web y 30 backend. Bloque 6 no iniciado.

- ADR-066: aceptación funcional bloque 5 13/13 y regresión acumulada bcaf52c/b756e7a confirmadas por usuario; API 30/30 e importación 4/4. Total funcional 64/64.
- ADR-067: auditoría final focalizada: guardia Host loopback y origen de mutaciones, prevenir alias de IDs importados, validar preview malformado. Sin autenticación ni publicación remota. Tres grupos nuevos, exigir web 24/24 y API 32/32, DB 6/6, dominio/build PASS en SHA final. PR borrador sin merge, AO-009 pendiente.
