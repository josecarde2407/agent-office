# AO-007 — Orquestador simulado

Generar plan desde el objetivo y alcance del proyecto. Si existen tareas no completadas, se reutilizan y se proponen responsables según palabras clave y especialidad; las asignaciones activas se conservan. Si no existen, se proponen tres tareas genéricas: Search First, propuesta de solución y validación. Se requiere QA activo. El usuario puede cambiar responsables y debe aprobar el plan antes de iniciar. No se realiza investigación ni trabajo real.

Cada tarea pasa a en progreso y luego a revisión con resultado ficticio (intervalo de 2.5 s). La persona acepta o rechaza la revisión; dos reintentos como máximo, después bloqueo. Al terminar todas las tareas se detiene la ejecución y se requiere aprobación final. Pausar detiene transiciones; cancelar conserva completadas y devuelve la tarea en trabajo/revisión a pendiente. Kanban, avance, historial y estado visual derivan del mismo Workspace. Durante ejecución se bloquean controles incompatibles.

## Casos de validación local
1. `npm run build` sin errores.
2. Crear proyecto sin tareas, generar plan y verificar tres propuestas y especialistas.
3. Crear proyecto con tareas existentes, generar plan y verificar reutilización sin duplicados.
4. Cambiar responsable, verificar que requiere aprobación explícita y no inicia sin QA/activos.
5. Ejecutar y verificar paso automático de pendiente a en progreso y revisión, actividad 3D y resultado ficticio.
6. Aprobar QA y comprobar movimiento a completado, avance e historial; siguiente tarea automática.
7. Rechazar QA tres veces: dos reintentos y bloqueo definitivo del intento.
8. Pausar antes de revisión, esperar, continuar; no transiciones durante pausa.
9. Cancelar durante trabajo/revisión; conservar completadas y devolver actual a pendiente.
10. Finalizar todas las tareas y aprobar cierre; no más eventos después del cierre.
11. Verificar bloqueo de edición y demo durante ejecución; compatibilidad con AO-005 y AO-006.
12. Recargar tras cancelar/completar: conservar tareas e historial. Si se recarga durante ejecución, no se reanuda automáticamente; cambiar manualmente las tareas en progreso/revisión a pendiente antes de generar otro plan.

## Limitaciones
Controlador y plan en memoria; no hay ejecución real, análisis IA, dependencias de tareas, concurrencia ni persistencia de intentos entre sesiones. Máximo 30 tareas y dos reintentos por tarea por ejecución. QA requiere decisión humana, no evaluación automática del contenido. PR #5 integrado tras AO-006, merge commit a70dd9c. ChatGPT no ejecutó build ni navegador; evidencia local registrada abajo.

## Incidencia de aprobación del plan
El usuario confirmó compilación de la versión inicial y reportó casilla de aprobación deshabilitada (1/15 pruebas aprobadas). La revisión estática detectó un bloqueo global de cualquier tarea working/review, incluso en proyectos con responsables distintos. Se limita el bloqueo a tareas activas del proyecto seleccionado o a tareas activas de otros proyectos que ocupan responsables o QA reservados por el plan. Se muestra el motivo junto a la casilla y se permite elegir QA activo según especialidad. La aprobación se invalida cuando aparece una restricción o cambia un responsable/QA. Se conserva la revalidación antes de iniciar. La causa exacta del bloqueo en el navegador del usuario no se ha reproducido. Regresión pendiente: proyecto independiente con agentes distintos (permitido), conflicto de responsable/QA (bloqueado), QA inactivo, tarea sin asignar, demo activa, plan obsoleto y ejecución sin aprobación (bloqueados). Corrección validada posteriormente (ver cierre).

## Cierre de aceptación
Build aislado 78037b6 aprobado con Node 22.23.5; usuario aprobó corrección de bloqueo 6/6, reutilización y asignación por especialidad. Codex probó directamente conflictos, transiciones, dos reintentos y bloqueo, cancelación, aprobación, avance e historial en memoria; no probó en esa sesión botones ni recarga. AO-007.1 aporta la aceptación en navegador: inicio inmediato, QA y avance, pausa/reanudación, cancelación y persistencia, tercer rechazo bloquea y cierre final detiene. La recuperación tras recarga activa queda para AO-008. El intervalo original de 2.5 s pasa a 8 s en AO-007.1. Sin CI registrado.
