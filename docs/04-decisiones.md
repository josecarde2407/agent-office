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
