# AO-005 — Gestión de agentes

## Alcance
Alta, edición, desactivación y reactivación de agentes; nombre, especialidad, descripción, color, instrucciones, proveedor, modelo y límite de tokens. Hasta 24 registros, oficinas en filas de tres, solo agentes activos en la escena. Configuración declarativa sin llamadas IA ni credenciales. No se agregan dependencias.

## Persistencia
Clave `agent-office.agents.v1` en LocalStorage del navegador. Validación de estructura, IDs únicos, límite y campos; ante datos inválidos se muestra aviso y catálogo inicial, que reemplazará los datos anteriores solo al guardar. Si falla la escritura, se informa que los cambios son de sesión. No existe sincronización entre navegadores ni persistencia de estados de ejecución. Guardar cambios reinicia estados, simulación e historial.

## Casos de prueba local

```powershell
npm ci
npm run build
npm run dev
```

1. Cinco agentes iniciales con oficina visible.
2. Alta de un sexto y séptimo agente; expansión de filas y selección del nuevo escritorio.
3. Edición de nombre, especialidad, color, descripción, instrucciones, proveedor, modelo y tokens.
4. Validación de campos obligatorios y rango entero 1–128000.
5. Cancelar no guarda; seleccionar otro agente mientras se edita no descarta el formulario.
6. Recargar conserva todos los campos y los agentes creados.
7. Desactivar elimina estación y personaje pero conserva configuración; reactivar los restaura.
8. Los agentes desactivados no reciben eventos de simulación; los nuevos admiten cambio de estado manual.
9. Seis estados y movimientos de AO-004, incluyendo reunión y regreso con más agentes.
10. Todos desactivados: escena y lista operativas, simulación no disponible.
11. Capacidad máxima de 24 registros, legibilidad y fluidez con oficina ampliada.
12. Datos locales inválidos o escritura bloqueada: aviso y recuperación controlada (opcional en perfil de prueba).

## Limitaciones
No hay eliminación definitiva, permisos ejecutables, almacenamiento de secretos, orquestación de agentes nuevos ni backend. Las rutas son predefinidas sin colisiones físicas. La cámara se reinicia cuando cambia la composición activa. ChatGPT no ejecutó build ni navegador; evidencia local registrada abajo.

## Aceptación funcional
El usuario confirmó 14/14 pruebas aprobadas sin observaciones: agentes iniciales, alta de sexto y séptimo, expansión, edición y color, configuración IA, validación de campos, cancelación, persistencia, desactivación, reactivación, estados manuales, simulación anterior, oficina vacía y fluidez. Build aislado aprobado por Codex con Node 22.23.5 en ac7a94c, sin nuevas dependencias. Sin CI registrado. PR #3 integrado mediante merge commit 5f564b4; cierre técnico y funcional aprobado.
