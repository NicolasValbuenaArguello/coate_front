import { Routes } from '@angular/router';

import { DashboardPersonalComponent } from './components/Personal/dashboard-personal/dashboard-personal.component';
import { PersonalNovedadesComponent } from './components/Personal/excel-upload/excel-upload.component';
import { AreasSubareasComponent } from './components/areas/areas-subareas/areas-subareas.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { UnidadesComponent } from './components/configuracion/unidades/unidades.component';
import { LoginComponent } from './components/login/login.component';
import { NosotrosComponent } from './components/nosotros/nosotros.component';
import { PlaceholderPageComponent } from './components/placeholder-page/placeholder-page.component';
import { ListadoPlataformasComponent } from './components/plataformas/listado-plataformas/listado-plataformas.component';
import { CrearUsuarioComponent } from './components/usuarios/crear-usuario/crear-usuario.component';
import { UsuariosComponent } from './components/usuarios/usuarios/usuarios.component';
import { authGuard } from './guards/auth.guard';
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
      { path: 'personal/cargue', component: PersonalNovedadesComponent },
      { path: 'personal/dashboard', component: DashboardPersonalComponent },

      // AREAS
      { path: 'areas/subareas', component: AreasSubareasComponent },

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
      { path: 'configuracion', component: DashboardComponent },

      // PROYECTOS
      {
        path: 'proyectos/creacion',
        component: PlaceholderPageComponent,
        data: {
          title: 'Proyectos',
          description: 'Gestion de proyectos'
        }
      },
      {
        path: 'proyectos/listado',
        component: PlaceholderPageComponent,
        data: {
          title: 'Proyectos Listado',
          description: 'Listado de proyectos'
        }
      },
      {
        path: 'proyectos/dashboard',
        component: PlaceholderPageComponent,
        data: {
          title: 'Proyectos Dashboard',
          description: 'Dashboard de proyectos'
        }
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
      {
        path: 'configuracion/configuracion',
        component: UnidadesComponent,
        data: {
          title: 'Configuracion',
          description: 'Modulo de configuracion'
        }
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
