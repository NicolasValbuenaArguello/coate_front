import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class SessionService {

  constructor(private authService: AuthService) {}

  getRoles(): string[] {
    const rol = this.authService.getRol();
    return rol ? [rol] : [];
  }

  getPermisos(): string[] {
    return this.authService.getPaginas().filter(p => p.tiene_permiso).map(p => p.ruta);
  }

  tieneRol(rol: string): boolean {
    return this.getRoles().includes(rol);
  }

  tienePermiso(permiso: string): boolean {
    return this.getPermisos().includes(permiso);
  }

  limpiar() {
    this.authService.logout();
  }
}
