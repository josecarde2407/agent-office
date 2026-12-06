# AO-008.6 — Integración frontend

## Bloque 1 — Cliente API y conectividad
Base main 233803b; regresión local comunicada: dominio PASS, DB 6/6, API 26/26, build PASS 4.80 s. Rama única feature/ao-008-6-frontend-integration. Usuario confirmó eliminación de 11 ramas y auto-delete; auditoría remota confirmó dos ramas. Search First: reutilizar tipos/validadores del dominio, contratos REST existentes, App demo y configuración Vite. No modificar backend, SQLite, migraciones, lockfile o fuentes de dominio.

Cliente src/api/client.ts usa URL relativa /api/v1, fetch, timeout 8 s por petición, abort externo para consultas, errores HTTP/network/timeout/aborted/protocol. Snapshot consulta readiness esquema 2, workspace y ejecución activa de manera secuencial; no es transacción conjunta y puede observar cambios entre GET. Valida forma del snapshot; métodos CRUD/ejecución tipados preparados sin conexión a formularios. No reintentar mutaciones automáticamente. Polling src/api/polling.ts agenda siguiente ciclo 2 s tras resolver/rechazar, aborta al desmontar e ignora resultados tardíos. Cada ciclo tiene tres solicitudes secuenciales; no es intervalo fijo.

Selector explícito en main.tsx: demo original App solo se monta al seleccionar demo. Conectado solo lectura, no monta App ni temporizador local, conserva último snapshot con aviso de desconexión; reconectar explícitamente. No guarda preferencia de modo; recargar vuelve al selector. No lee ni escribe datos LocalStorage en modo conectado. Importación, entidades, orquestador conectado y sincronización 3D pendientes de bloques posteriores. Cambiar de demo requiere confirmar que se detiene simulación local.

Vite dev/preview loopback 127.0.0.1 con proxy fijo a 127.0.0.1:3001; usar configuración API por defecto. No usar --host para exponer proxy. Build estático sin proxy requiere servidor local compatible; demo no depende de API. Sin autenticación ni publicación remota.

## Validación pendiente
Ejecutar npm run test:web-api (7 grupos previstos), npm run test:domain, npm run test:db, npm run test:api, npm run build. Pruebas Node existentes y compilación TypeScript separada sin dependencias. Verificar en navegador selector, demo sin API, conexión con API, desconexión/reconexión, salir de modo conectado sin consultas posteriores y LocalStorage intacto. No se ejecutaron pruebas en entorno remoto. No abrir PR final hasta terminar bloques acordados. AO-009 no iniciado.
