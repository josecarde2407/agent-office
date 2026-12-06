# Arquitectura propuesta v1.0

## Stack
React + TypeScript + Vite; Three.js + React Three Fiber; Tailwind CSS; Zustand; Node.js + Fastify; Zod; SQLite; Vitest y Playwright; GitHub. Supabase opcional posterior y Vercel Hobby exclusivamente para demo personal no comercial. Versiones por fijar tras validar compatibilidad.

## Separación de responsabilidades
- Frontend: escena 3D y paneles; consume estado del dominio, no ejecuta agentes ni conserva secretos.
- Dominio: agentes, tareas, planes, proyectos, estados, aprobaciones.
- Orquestador: máquina de estados, dependencias, cola, límites y cancelación. Inicialmente un trabajador y ejecución secuencial.
- Adaptadores: contrato común para proveedor IA simulado, Ollama y futuros proveedores; normalizar resultados y capacidades sin asumir compatibilidad total.
- Persistencia: repositorios SQLite en modo local; almacenamiento local del navegador solo para demo sin backend. Futuro adaptador PostgreSQL/Supabase.
- Eventos: API REST inicialmente; SSE o WebSocket cuando se requiera actividad en vivo. No depender de la escena para ejecutar tareas.

## Entidades propuestas
agents, agent_roles, providers, projects, tasks, task_dependencies, executions, approvals, activity_logs, usage_metrics, agent_tools, project_memory. Identificadores, marcas temporales, estados y referencias explícitas. Separar secreto de configuración pública.

## Seguridad y control de consumo
Search First, alcance por tarea, lista permitida de herramientas, aprobación humana de efectos sensibles, credenciales solo en backend y fuera de Git, validación de entradas y salidas, máximo de pasos/reintentos/tokens, cancelación, timeout, registro de eventos. Sin shell arbitrario en MVP. No confiar en texto de modelos como autorización. Modo local vinculado a localhost; no exponer Ollama ni credenciales públicamente. Demo aislada de datos reales. Antes de publicar acceso real remoto: autenticación, autorización y pruebas.

## Propuesta de estructura
```
agent-office/
  apps/web/
  apps/api/
  packages/domain/
  packages/agent-runtime/
  packages/providers/
  docs/
  tests/
  README.md
  .gitignore
  .env.example
```
Crear solo los directorios necesarios por fase; evitar sobrearquitectura.

## Referencias
- https://r3f.docs.pmnd.rs/getting-started/introduction
- https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx
- https://vercel.com/docs/plans/hobby
- https://supabase.com/pricing
- https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus

## Restricciones
ChatGPT Plus no implica API ilimitada. Ollama requiere recursos locales y equipo activo. La demo pública no necesita acceso al equipo local. Los planes gratuitos están sujetos a condiciones y cuotas. No se ha comprobado hardware, permisos GitHub ni ejecución de código todavía.

## Estado AO-008.1
Dominio compartido en `packages/domain/src`: entidades, validaciones, planificación y transiciones. `DomainContext` inyecta reloj e identificadores. El frontend conserva adaptadores, LocalStorage y temporizador; todavía no hay API, SQLite ni runtime servidor. Se reutiliza TypeScript existente y se compilan pruebas con biblioteca ES2022 sin DOM. No se introduce un workspace npm adicional todavía para evitar cambios de lockfile.

## AO-008.2 — Persistencia local
`packages/persistence` incorpora esquema SQLite versionado, inicialización y pruebas Node. No depende de React ni se importa desde web. Base local `data/agent-office.sqlite`, ignorada por Git. Fastify, repositorios CRUD, migración LocalStorage y recuperación del orquestador siguen pendientes.

## AO-008.3 — API local
`apps/api` contiene servidor Fastify 5 ESM, fábrica sin escucha para pruebas, configuración loopback, diagnósticos HTTP v1 y ciclo de vida SQLite. El frontend sigue en modo LocalStorage. Lockfile generado localmente y publicado; instalación reproducible y pruebas de API aprobadas (6/6). CRUD, persistencia de entidades y conexión del frontend pendientes.

## AO-008.4 — Entidades
`packages/persistence/src/entities.mjs` contiene repositorio SQLite; `apps/api/src/entity-service.mjs` reutiliza dominio compilado y `entity-routes.mjs` expone contratos HTTP v1. Catálogo inicial idempotente, escrituras e historial transaccionales. Frontend permanece LocalStorage; ejecuciones siguen sin servicio. Validación focalizada aprobada (12/12 grupos de API), persistencia tras reinicio y rollback comprobados. AO-008.5 pendiente.

## AO-008.5 — Ejecuciones
Servidor local controla planificación y máquina de estados del dominio; SQLite v2 conserva snapshot aprobado, pasos, decisiones y actividad. Scheduler único con recuperación en pausa; exclusividad local mediante transacción de escritor sobre companion SQLite antes de abrir la DB operativa. Frontend todavía usa su orquestador simulado independiente. Validación focalizada aprobada en Windows (6/6 DB, 26/26 API), incluyendo exclusividad multiproceso, cierre normal y forzado y recuperación terminal. Mantener companion y DB intactos mientras estén abiertos; una instancia local por DB. AO-008.6 pendiente.
