# AO-006 — Proyectos y tareas

Crear y editar proyectos con nombre, objetivo y alcance. Crear y editar tareas con responsable, descripción, prioridad, estado y resultado. Kanban con cinco columnas y cambio de estado por selector. Avance = completadas / total; sin tareas = 0%. Historial de hasta 500 eventos, almacenamiento local separado del catálogo de agentes.

## Aceptación pendiente
1. Compilar con `npm run build`.
2. Crear y editar dos proyectos; verificar aislamiento de tareas e historial.
3. Crear tareas, asignar agentes activos y probar las tres prioridades.
4. Validar título y objetivo obligatorios, cancelar edición.
5. Mover por las cinco columnas y comprobar avance (0%, parcial, 100%).
6. Impedir iniciar sin agente activo o con otra tarea en progreso del mismo agente.
7. Verificar estado 3D: en progreso = trabajando, revisión = aprobación, bloqueo = bloqueado, completar = disponible si no hay otra tarea activa.
8. Desactivar responsable en progreso: tarea bloqueada e historial registrado.
9. Recargar: conservar proyectos, tareas, resultados e historial; recuperar estados visuales.
10. Verificar compatibilidad con AO-005 y simulador anterior cuando no hay tareas activas.

## Limitaciones
No hay ejecución IA, backend, borrado, arrastrar y soltar, ni sincronización entre dispositivos. Historial resumido y limitado a 500 eventos. No se verificó build en este entorno. Rama temporal basada en AO-005; PR apilado contra dicha rama. Cerrar AO-005 con evidencia de build antes de integrar AO-006; luego actualizar base y resolver posibles diferencias de historial por squash.
