# AO-003 — Oficina virtual 3D

Implementación en rama `feature/ao-003-office-3d`. Se reutiliza el catálogo de agentes y la selección de AO-002. Sin APIs, backend ni recursos gráficos externos.

## Validación local pendiente

```powershell
npm install
npm run build
npm run dev
```

`npm install` actualizará el lockfile raíz; incluirlo en la rama antes de integrar. Comprobar cinco estaciones y personajes, sala de reuniones, giro y zoom, selección bidireccional escena/lista, vista móvil y alternativa sin WebGL. Medir fluidez en el equipo real. No se ejecutaron pruebas de compilación o navegador desde ChatGPT.

AO-004 incorporará movimiento y estados vinculados a tareas. No integrar a main hasta validar AO-003.
