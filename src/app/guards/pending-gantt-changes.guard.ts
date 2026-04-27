import { CanDeactivateFn } from '@angular/router';

import { DiagramaGanttProyectoComponent } from '../components/proyectos/diagrama-gantt-proyecto/diagrama-gantt-proyecto.component';

export const pendingGanttChangesGuard: CanDeactivateFn<DiagramaGanttProyectoComponent> = (component) => {
  return component.confirmarSalidaConCambiosPendientes();
};