import { Routes } from '@angular/router';

import { DashboardPersonalComponent } from './components/Personal/dashboard-personal/dashboard-personal.component';
import { CarguePersonalCoateComponent } from './components/Personal/cargue-personal-coate/cargue-personal-coate.component';
import { AreasSubareasComponent } from './components/configuracion/areas-subareas/areas-subareas.component';
import { ConfiguracionGeneralComponent } from './components/configuracion/configuracion-general/configuracion-general.component';
import { CreacionCarpetasComponent } from './components/configuracion/configuracion-general/creacion-carpetas/creacion-carpetas.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { UnidadesComponent } from './components/configuracion/configuracion-general/unidades/unidades.component';
import { LoginComponent } from './components/login/login.component';
import { NosotrosComponent } from './components/nosotros/nosotros.component';
import { PlaceholderPageComponent } from './components/placeholder-page/placeholder-page.component';
import { ListadoPlataformasComponent } from './components/plataformas/listado-plataformas/listado-plataformas.component';
import { CrearProyectoComponent } from './components/proyectos/crear-proyecto/crear-proyecto.component';
import { DashboardProyectosComponent } from './components/proyectos/dashboard-proyectos/dashboard-proyectos.component';
import { DiagramaGanttProyectoComponent } from './components/proyectos/diagrama-gantt-proyecto/diagrama-gantt-proyecto.component';
import { DocumentacionSoporteProyectoComponent } from './components/proyectos/documentacion-soporte-proyecto/documentacion-soporte-proyecto.component';
import { ListadoProyectosComponent } from './components/proyectos/listado-proyectos/listado-proyectos.component';
import { TablaTrlProyectoComponent } from './components/proyectos/tabla-trl-proyecto/tabla-trl-proyecto.component';
import { CrearUsuarioComponent } from './components/usuarios/crear-usuario/crear-usuario.component';
import { UsuariosComponent } from './components/usuarios/usuarios/usuarios.component';
import { authGuard } from './guards/auth.guard';
import { pendingGanttChangesGuard } from './guards/pending-gantt-changes.guard';
import { PrivateLayoutComponent } from './layouts/private-layout/private-layout.component';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'nosotros', component: NosotrosComponent },
  {
    path: '',
    component: PrivateLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', component: DashboardComponent },
      { path: 'home', component: DashboardComponent },

      // USUARIOS
      { path: 'usuarios/nuevos', component: CrearUsuarioComponent },
      { path: 'usuarios/listado', component: UsuariosComponent },

      // PERSONAL
      { path: 'personal/cargue', component: CarguePersonalCoateComponent },
      { path: 'personal/dashboard', component: DashboardPersonalComponent },

      // CONFIGURACION
      { path: 'areas/subareas', redirectTo: 'configuracion/general/areas-subareas', pathMatch: 'full' },
      { path: 'configuracion', redirectTo: 'configuracion/general', pathMatch: 'full' },
      { path: 'configuracion/configuracion', redirectTo: 'configuracion/general', pathMatch: 'full' },
      {
        path: 'configuracion/general',
        component: ConfiguracionGeneralComponent,
        children: [
          { path: '', redirectTo: 'areas-subareas', pathMatch: 'full' },
          { path: 'areas-subareas', component: AreasSubareasComponent },
          { path: 'unidades', component: UnidadesComponent },
          { path: 'creacion-carpetas', component: CreacionCarpetasComponent }
        ]
      },

      // ORDENES
      { path: 'ordenes/crear', component: DashboardComponent },
      {
        path: 'ordenes/creacion',
        component: PlaceholderPageComponent,
        data: {
          title: 'Ordenes',
          description: 'Gestion de ordenes'
        }
      },
      { path: 'ordenes/listado', component: ListadoPlataformasComponent },
      {
        path: 'ordenes/dashboard',
        component: PlaceholderPageComponent,
        data: {
          title: 'Ordenes Dashboard',
          description: 'Dashboard de ordenes'
        }
      },

      { path: 'calendario', component: DashboardComponent },
      {
        path: 'calendario/calendario',
        component: PlaceholderPageComponent,
        data: {
          title: 'Calendario',
          description: 'Calendario de actividades'
        }
      },

      { path: 'reportes', component: DashboardComponent },

      // PROYECTOS
      {
        path: 'proyectos/creacion',
        component: CrearProyectoComponent
      },
      {
        path: 'proyectos/editar/:id',
        component: CrearProyectoComponent
      },
      {
        path: 'proyectos/:id/documentacion-soporte',
        component: DocumentacionSoporteProyectoComponent
      },
      {
        path: 'proyectos/:id/diagrama-gantt',
        component: DiagramaGanttProyectoComponent,
        canDeactivate: [pendingGanttChangesGuard]
      },
      {
        path: 'proyectos/:id/trl',
        component: TablaTrlProyectoComponent
      },
      {
        path: 'proyectos/listado',
        component: ListadoProyectosComponent
      },
      {
        path: 'proyectos/dashboard',
        component: DashboardProyectosComponent
      },

      // CHAT
      {
        path: 'chat/chat',
        component: PlaceholderPageComponent,
        data: {
          title: 'Chat',
          description: 'Modulo de chat'
        }
      },
      {
        path: 'chat/foro',
        component: PlaceholderPageComponent,
        data: {
          title: 'Foro',
          description: 'Modulo de foro'
        }
      },
    ]
  },
  { path: '**', redirectTo: '' }
];
