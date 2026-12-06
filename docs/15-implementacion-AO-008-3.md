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

## Bloqueo y validación
El entorno de ChatGPT devolvió EAI_AGAIN al consultar registry.npmjs.org. Se fija Fastify en el manifiesto, pero package-lock.json sigue siendo el de la base y no es compatible con npm ci del nuevo workspace. No fusionar hasta generar lockfile real y comprobar pruebas. En entorno con red, desde raíz y Node 22.23.5:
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
Pruebas implementadas: configuración local, tres contratos, validación/404, readiness 503 y health 200, errores 500 sin detalles, cierre de conexión y fallo de inicio. Pendientes de ejecución; no afirmar PASS. No implementar AO-008.4.
