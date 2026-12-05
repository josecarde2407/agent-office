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

AO-002: estructura npm workspaces, React, TypeScript y Vite; pantalla inicial con cinco agentes seleccionables. Todos los estados son simulados. No hay backend, persistencia ni llamadas IA. AO-003 incorpora una oficina low-poly con Three.js, React Three Fiber y Drei, cámara ortográfica, cinco estaciones, sala de reuniones y selección sincronizada. Compilación y ocho criterios de aceptación de AO-003 aprobados localmente.

Documentación en `docs/`. No se requieren credenciales ni APIs de pago.

Repositorio: `josecarde2407/agent-office`.

## AO-004 — Actividad simulada

Seis estados por agente, selección sincronizada, cambio manual, simulación finita con pausa/reanudación/reinicio e historial local en memoria. Movimiento hacia reuniones y regreso, animación de trabajo y señal visual de estado. Validado localmente (11/11 pruebas aprobadas); no utiliza proveedores IA ni nuevas dependencias.
