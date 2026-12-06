# AO-008.1 — Dominio compartido

## Alcance
Base main b2f4d42, fase de simulación aceptada. Search First: reutilizar agents.ts, projects.ts, orchestrator.ts y reglas de ProjectBoard/App/OrchestratorPanel. No se cambia UI, motor 3D, intervalo de 8 s, claves de LocalStorage, formato de datos ni dependencias.

## Estructura
- packages/domain/src/agents.ts: Agent, Provider, catálogo inicial y validación.
- packages/domain/src/projects.ts: Project, Task, History, Workspace, estados, prioridades, integridad de referencias, avance, historial, asignación y bloqueo por desactivación.
- packages/domain/src/orchestrator.ts: Plan, Run, generación, conflictos, inicio, tick, QA/reintentos, pausa, reanudación, cancelación y cierre.
- packages/domain/src/index.ts: entrada compartida.
- apps/web/src/domainContext.ts: generación de UUID y reloj en adaptador web; agents.ts, projects.ts y orchestrator.ts mantienen firmas previas mediante delegación. TICK_MS queda en web.

El contexto requerido es {newId:()=>string, now:()=>string}. Las funciones no acceden a React, DOM, crypto, reloj real ni LocalStorage. La interfaz sigue autorizando inicio y bloqueando operaciones incompatibles. El dominio no es todavía una frontera de autenticación ni un motor servidor; startRun valida el plan, pero autorización y exclusión de concurrencia serán responsabilidad del servicio backend. Se conservan reglas previas, sin añadir validación de entradas API ni recuperación de Run.

## Validación
Desde la raíz, con dependencias existentes y Node 22:
```sh
npm run test:domain
npm run build
npm run dev
```
El test compila con ES2022 sin DOM, tipos ambientales desactivados y ejecuta aserciones deterministas en Node. No usa framework ni nuevas dependencias. Salida temporal .domain-test ignorada por Git. Casos: catálogo duplicado, integridad, planificación, reutilización, especialidad, conflictos de responsable/QA, QA inactivo, inicio inválido, primera transición inmediata, IDs y tiempos inyectados, no mutación, doble asignación, desactivación, pausa/reanudación, QA, avance, cancelación, reintentos, cierre y no-op terminal.

Regresión manual: catálogo, proyectos, persistencia al recargar, planificación, aprobación, animaciones, QA, pausa, reintentos, cancelación, cierre y navegación. No se requiere borrar LocalStorage.

## Límites de verificación
Implementación remota revisada por lectura y comparación de Git. No se ha ejecutado build ni pruebas de la rama desde ChatGPT: el entorno local de trabajo no puede resolver github.com y el conector GitHub no ejecuta código. Validar localmente antes de fusionar. Sin SQLite, Fastify ni nuevas dependencias. La persistencia de ejecución sigue pendiente de AO-008.5.
