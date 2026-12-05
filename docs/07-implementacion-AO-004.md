# AO-004 — Comportamiento de agentes

Estados: disponible, trabajando, coordinando, esperando aprobación, bloqueado y desconectado. El estado se comparte entre escena, lista y panel. El simulador aplica 16 eventos cada siete segundos y finaliza automáticamente. El botón Detener pausa los eventos; las animaciones del estado actual pueden continuar. Reiniciar devuelve los agentes a disponible y limpia el historial. El cambio manual permite probar todos los estados.

## Validación pendiente

- `npm ci` y `npm run build` sin errores.
- Verificar los seis estados desde el selector y la coherencia de etiquetas, colores y panel.
- Verificar traslado a reunión y regreso, selección durante el movimiento, animación de trabajo.
- Verificar iniciar, detener, continuar, reiniciar y finalización automática; historial limitado y sin eventos después de detener.
- Verificar fluidez y posibles cruces con mobiliario. No hay física ni detección de colisiones.
- Verificar que AO-003 continúa funcionando.

Sin nuevas dependencias, APIs, backend ni persistencia. No se ejecutaron pruebas de navegador ni compilación desde ChatGPT. No fusionar hasta aceptación local.
