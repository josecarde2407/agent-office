# AO-008.3 — Fastify y API REST

## Base y alcance
Main f12f582: usuario confirmó test:domain PASS, test:db 5/5 PASS, db:init versión 1, build PASS en 7.18 segundos. Se reutiliza openDatabase del paquete persistence; no se modifica dominio, UI, motor 3D ni LocalStorage. No CRUD, integración del frontend ni recuperación de ejecución.

## Search First
Fastify 5.12.8, versión estable consultada en npm; Fastify 5 soporta Node >=20. Objetivo Node 22.23.5. Se utiliza JSON Schema y Fastify Inject con Node test runner; no Zod, Express, CORS ni ORM.
Referencias:
- https://www.npmjs.com/package/fastify
- https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/
- https://fastify.dev/docs/latest/Reference/Server/
- https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/
- https://fastify.dev/docs/latest/Guides/Testing/
- https://fastify.dev/docs/latest/Reference/Hooks/

## Configuración
AO_API_HOST: 127.0.0.1 (default) o ::1; no se permiten hosts externos, nombres DNS ni wildcard. AO_API_PORT: entero 1..65535, default 3001. AO_DATABASE_PATH: ruta no vacía, default data/agent-office.sqlite, relativa a cwd si se proporciona; :memory: para pruebas. Inicialización/migración mediante openDatabase; fallo de inicialización impide escuchar. La fábrica buildServer no abre puerto. index.mjs escucha y gestiona SIGINT/SIGTERM; Fastify onClose libera la conexión SQLite. No exponer a redes externas; loopback no constituye autenticación. No registrar secretos en configuración.

## Contratos
GET /api/v1/health — 200 {"status":"ok"}. No consulta DB.
GET /api/v1/ready — 200 {"status":"ok","database":"ok","schemaVersion":1}. Verifica acceso a historial, FK activas y versiones/nombres/checksums esperados. Si falla, 503 {"error":{"code":"DATABASE_UNAVAILABLE","message":"Database not ready"}}. No es integrity_check completo en cada solicitud.
GET /api/v1/info — 200 {"name":"Agent Office","version":"0.1.0","apiVersion":"v1","mode":"local"}.
Sin parámetros de consulta; adicionales rechazados con 400. Errores normalizados {error:{code,message}}; 404 NOT_FOUND, 500 INTERNAL_ERROR, 400 BAD_REQUEST, otros 4xx REQUEST_ERROR. No se exponen mensajes internos ni rutas de DB en respuestas. JSON Schema para respuesta y query; cache-control no-store. No CORS ni autenticación en esta fase.

## Bloqueo inicial resuelto y procedimiento de validación
Durante la implementación, el entorno de ChatGPT devolvió EAI_AGAIN al consultar registry.npmjs.org. El bloqueo se resolvió generando el lockfile real en el equipo del usuario y validando npm ci; el commit c3acf22 fue publicado tras resolver la autenticación HTTPS. En entorno con red, desde raíz y Node 22.23.5:
```sh
npm install --package-lock-only --ignore-scripts
npm ci
npm run test:domain
npm run test:db
npm run test:api
npm run build
npm run api:start
```
Revisar que lockfile solo introduce workspace api y dependencias necesarias, sin actualizaciones ajenas. Confirmar las tres rutas por HTTP y cierre Ctrl+C; tests usan DB :memory: y Fastify Inject. Revisar git status y comprobar que data/ permanece ignorado. Conservar el lockfile en esta rama y validar su commit antes de fusionar.
Pruebas implementadas: configuración local, tres contratos, validación/404, readiness 503 y health 200, errores 500 sin detalles, cierre de conexión y fallo de inicio. Resultados aprobados, registrados a continuación. No implementar AO-008.4.

## Aceptación técnica — 2026-12-06
- Commit validado y publicado: `c3acf2214d3d521942a8c870d24459dc3941c6a7`, base `f12f582`. Node 22.23.5. El commit añade únicamente el lockfile respecto a a8ba2f1.
- `npm install --package-lock-only --ignore-scripts` y `npm ci` correctos; npm reportó 0 vulnerabilidades durante la validación local (no constituye garantía de seguridad permanente). Lockfile v3, Fastify 5.12.8 fijado, 183 entradas preexistentes sin cambios (excluyendo raíz), 49 entradas nuevas incluidas las del workspace; manifiestos coherentes.
- `npm run test:domain` PASS; `npm run test:db` 5/5 PASS; `npm run test:api` 6/6 PASS; `npm run build` PASS (602 módulos, 15.18 s en validación manual).
- HTTP real en 127.0.0.1:3001: health 200 status ok; ready 200 database ok, schemaVersion 1; info 200 Agent Office 0.1.0, API v1, mode local. Cierre seguro de SQLite comprobado en suite y reportado en validación técnica.
- Advertencias no bloqueantes: node:sqlite experimental en Node 22; chunk OfficeScene 904.94 kB minificado / 245.10 kB gzip. Sin cambios en frontend, motor 3D, dominio, persistencia ni LocalStorage respecto a la base.
- Push del commit confirmado por usuario; rama local/remota sincronizada y working tree limpio. No se registran CI ni revisiones formales en GitHub al comprobar. Evidencias locales comunicadas por el usuario; no se ejecutaron nuevas pruebas en el cierre. Ningún defecto bloqueante identificado.
- Autorización de cierre por merge commit del PR #9; cambios posteriores exclusivamente documentales. Fastify única dependencia directa añadida en implementación. AO-008.4 no iniciado.

## Validación acumulada de main
Usuario confirmó fast-forward a f4c4d54 y working tree limpio. test:domain PASS, test:db 5/5 PASS, test:api 6/6 PASS y build PASS en 6.39 s (602 módulos). Advertencias conocidas de SQLite experimental y OfficeScene 904.94 kB.
