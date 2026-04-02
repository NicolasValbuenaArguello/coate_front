import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { LayoutService } from '../../services/layout.service';
import { PermisoService } from '../../services/permiso.service';

interface SubMenuItem {
  label: string;
  route: string;
  description: string;
}

interface MenuItem {
  label: string;
  icon: string;
  route?: string;
  description?: string;
  expanded?: boolean;
  children?: SubMenuItem[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit {
  menu: MenuItem[] = [];
  rolUsuario = '';

  constructor(
    public layout: LayoutService,
    private router: Router,
    private permisoService: PermisoService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.rolUsuario = this.authService.getRol() || '';
    this.permisoService.cargar();
    this.construirMenu();
    this.expandActiveMenu();
  }

  construirMenu() {
    this.menu = [
      {
        label: 'Home',
        icon: '🏠',
        route: '/home',
        description: 'Panel principal'
      },
      {
        label: 'Usuarios',
        icon: '👤',
        children: [
          {
            label: 'Usuarios Ingreso',
            route: '/usuarios/nuevos',
            description: 'Creacion de usuarios'
          },
          {
            label: 'Usuarios Listados',
            route: '/usuarios/listado',
            description: 'Listado y gestion de usuarios'
          }
        ]
      },
      {
        label: 'Personal',
        icon: '🪖',
        children: [
          {
            label: 'Cargue Personal',
            route: '/personal/cargue',
            description: 'Carga masiva de novedades de personal'
          },
          {
            label: 'Dashboard Personal',
            route: '/personal/dashboard',
            description: 'Panel de estadisticas de personal'
          }
        ]
      },
      {
        label: 'Areas',
        icon: '🗂️',
        children: [
          {
            label: 'Areas',
            route: '/areas/subareas',
            description: 'Gestion de areas y subareas'
          }
        ]
      },
      {
        label: 'Ordenes',
        icon: '📋',
        children: [
          {
            label: 'Creacion',
            route: '/ordenes/creacion',
            description: 'Gestion de ordenes'
          },
          {
            label: 'Listado',
            route: '/ordenes/listado',
            description: 'Listado de ordenes'
          },
          {
            label: 'Dashboard',
            route: '/ordenes/dashboard',
            description: 'Dashboard de ordenes'
          }
        ]
      },
      {
        label: 'Proyectos',
        icon: '📁',
        children: [
          {
            label: 'Creacion',
            route: '/proyectos/creacion',
            description: 'Gestion de proyectos'
          },
          {
            label: 'Listado',
            route: '/proyectos/listado',
            description: 'Listado de proyectos'
          },
          {
            label: 'Dashboard',
            route: '/proyectos/dashboard',
            description: 'Dashboard de proyectos'
          }
        ]
      },
      {
        label: 'Calendario',
        icon: '📅',
        children: [
          {
            label: 'Calendario',
            route: '/calendario/calendario',
            description: 'Calendario de actividades'
          }
        ]
      },
      {
        label: 'Chat',
        icon: '💬',
        children: [
          {
            label: 'Chat',
            route: '/chat/chat',
            description: 'Modulo de chat'
          },
          {
            label: 'Foro',
            route: '/chat/foro',
            description: 'Modulo de foro'
          }
        ]
      },
      {
        label: 'Configuracion',
        icon: '⚙️',
        children: [
          {
            label: 'Configuracion',
            route: '/configuracion/configuracion',
            description: 'Modulo de configuracion'
          }
        ]
      }
    ];
  }

  toggle(item: MenuItem) {
    if (!item.children?.length) {
      this.navigate(item.route);
      return;
    }

    const nextState = !item.expanded;
    this.closeOtherMenus(item);
    item.expanded = nextState;
  }

  navigate(route?: string) {
    if (!route) {
      return;
    }

    this.router.navigate([route]);
  }

  isActive(item: MenuItem): boolean {
    if (item.route) {
      return this.isRouteActive(item.route);
    }

    return item.children?.some((child) => this.isRouteActive(child.route)) ?? false;
  }

  isRouteActive(route: string): boolean {
    return this.router.url.startsWith(route);
  }

  shouldShowMenuDot(item: MenuItem): boolean {
    if (!this.isActive(item)) {
      return false;
    }

    if (!item.children?.length) {
      return true;
    }

    return !item.expanded;
  }

  hasAccess(route: string): boolean {
    return this.permisoService.tienePermiso(route);
  }

  hasMenuAccess(item: MenuItem): boolean {
    if (this.rolUsuario === 'SUPER') {
      return true;
    }

    if (item.route) {
      return this.hasAccess(item.route);
    }

    return item.children?.some((child) => this.hasAccess(child.route)) ?? false;
  }

  toggleSidebar() {
    this.layout.toggleSidebar();
  }

  private closeOtherMenus(currentItem?: MenuItem) {
    this.menu.forEach((item) => {
      if (item !== currentItem && item.children?.length) {
        item.expanded = false;
      }
    });
  }

  private expandActiveMenu() {
    const activeMenu = this.menu.find(
      (item) => item.children?.some((child) => this.isRouteActive(child.route))
    );

    if (!activeMenu) {
      return;
    }

    this.closeOtherMenus(activeMenu);
    activeMenu.expanded = true;
  }

  logout() {
    localStorage.clear();
    sessionStorage.clear();
    this.router.navigate(['']);
  }
}
