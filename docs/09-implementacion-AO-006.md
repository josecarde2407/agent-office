# AO-006 — Proyectos y tareas

Crear y editar proyectos con nombre, objetivo y alcance. Crear y editar tareas con responsable, descripción, prioridad, estado y resultado. Kanban con cinco columnas y cambio de estado por selector. Avance = completadas / total; sin tareas = 0%. Historial de hasta 500 eventos, almacenamiento local separado del catálogo de agentes.

## Casos de aceptación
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
No hay ejecución IA, backend, borrado, arrastrar y soltar, ni sincronización entre dispositivos. Historial resumido y limitado a 500 eventos. Build local verificado por Codex. PR #4 retarget a main tras integrar AO-005; merge commit 5a94f46, sin squash.

## Incidencia durante aceptación
El usuario reportó 6/13 pruebas aprobadas, tarjetas aparentemente inmóviles y avance sin cambio; confirmó que los personajes sí cambian de estado. Revisión estática: Kanban y avance se derivan del mismo arreglo actualizado que la escena; el avance solo cuenta tareas `done`, y las columnas pueden quedar fuera del área visible por desplazamiento horizontal. Estas son hipótesis de presentación, no una causa reproducida en navegador. Se añade confirmación del cambio, desplazamiento automático a la tarjeta de destino y explicación explícita del avance. Se corrige además una restricción que impedía cambiar una tarea no activa si conservaba un responsable desactivado: se permite conservarlo sin iniciar trabajo, pero nuevas asignaciones e inicio requieren agente activo. No se cambia la fórmula de avance ni la escena. Pendientes de aquella revisión inicial; evidencia posterior registrada a continuación.

## Cierre de aceptación
Build aislado e4384c8 aprobado con Node 22.23.5. Usuario confirmó cambio manual y porcentaje, y cinco pruebas consolidadas: persistencia al recargar, historial, aislamiento, restricción de asignación simultánea y desactivación del responsable en progreso. La prueba de navegador de AO-007.1 confirmó 33% con 1/3 tareas completadas, cancelación y persistencia. No se afirma ejecución independiente de cada caso enumerado. Sin CI registrado. PR #4 integrado.
