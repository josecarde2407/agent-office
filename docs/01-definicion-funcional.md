# Definición funcional v1.0

## Decisiones del usuario
- Nombre: Agent Office.
- Finalidad: portafolio y herramienta personal.
- Autonomía: semiautónoma.
- Modelos: múltiples proveedores, incluidos modelos locales.
- Movimiento: automático.
- Presupuesto: sin suscripciones ni API de pago adicionales inicialmente.
- Estética: personajes geométricos y oficina 3D ligera, inspirada en Roblox; identidad visual propia.
- Desarrollo: principalmente mediante ChatGPT, Codex opcional.

## Módulos
Oficina virtual; gestión de agentes; proyectos; tareas; orquestación; proveedores IA; centro de control.

## Roles iniciales
Coordinador (planificación y delegación), Investigador (búsqueda y reutilización), Desarrollador (propuestas de código), Analista de datos (SQL y BI), QA (validación). Director humano: aprueba objetivos, planes y resultados. Los roles son configurables.

## Flujo
Objetivo -> plan -> aprobación humana -> ejecución de tareas según dependencias -> revisión QA -> aprobación final. Detener al cumplir objetivo o alcanzar límites. Los errores generan bloqueo o reintentos limitados. No ejecutar herramientas externas sin autorización.

## Estados
Agente: disponible, trabajando, coordinando, esperando aprobación, bloqueado, desconectado.
Tarea: pendiente, lista, en ejecución, en revisión, esperando aprobación, completada, fallida, cancelada.
Ejecución: iniciada, completada, fallida, cancelada. Registrar fechas y eventos.

## Oficina
Cinco escritorios, sala de reuniones, cámara ortográfica, personajes de cubos, iluminación sencilla. Movimiento por rutas predefinidas asociado a eventos, sin físicas ni navegación compleja. Panel accesible alternativo al 3D. Ampliable.

## Modalidades
- Demo: simulación explícita, datos ficticios, sin credenciales ni herramientas externas.
- Local: backend local + Ollama; requiere hardware compatible y equipo activo.
- Conectado: proveedores externos opcionales, deshabilitados hasta configuración y aprobación de presupuesto.

## Fuera de alcance inicial
Multijugador, editor de edificios, ejecución arbitraria de shell, cambios autónomos de repositorios, escritura en bases externas, agentes ilimitados, entrenamiento de modelos, servicio persistente en nube.
