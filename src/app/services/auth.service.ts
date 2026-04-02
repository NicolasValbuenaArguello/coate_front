import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly apiUrl = `${environment.api.authBaseUrl}/login`;
  private readonly tokenKey = 'token';
  private readonly pagesKey = 'paginas';
  private readonly userKey = 'usuario';
  private readonly roleKey = 'rol';

  constructor(private http: HttpClient) {}

  login(usuario: string, password: string, recordarSesion = false): Observable<any> {

    const usuarioNormalizado = usuario.trim();

    const formData = new FormData();

    formData.append('usuario', usuarioNormalizado);
    formData.append('password', password);

    return this.http.post<any>(this.apiUrl, formData).pipe(

      map((resp) => {
        if (!resp?.access_token) {
          throw new Error('La respuesta de autenticacion no contiene token.');
        }
        return resp;
      }),

      tap((resp) => {

        const storage = recordarSesion ? localStorage : sessionStorage;
        this.limpiarCredenciales();

        storage.setItem(this.tokenKey, String(resp.access_token));
        storage.setItem(this.pagesKey, JSON.stringify(this.normalizarPaginas(resp.paginas)));

        // guardar usuario autenticado sin exponer credenciales
        const usuarioAutenticado = typeof resp.usuario === 'string' && resp.usuario.trim()
          ? resp.usuario.trim()
          : usuarioNormalizado;

        storage.setItem(this.userKey, usuarioAutenticado);

        if (typeof resp.rol === 'string' && resp.rol.trim()) {
          storage.setItem(this.roleKey, resp.rol.trim());
        }

      }),

      catchError(this.handleError)
    );
  }


  logout() {

    this.limpiarCredenciales();

  }


  getToken(): string | null {
    return this.obtenerStorageConSesion().getItem(this.tokenKey);
  }


  getUsuario(): string | null {

    const usuario = this.obtenerStorageConSesion().getItem(this.userKey);

    return usuario ? usuario.trim() : null;

  }


  getPaginas(): any[] {

    const data = this.obtenerStorageConSesion().getItem(this.pagesKey);

    if (!data) {
      return [];
    }

    try {
      return this.normalizarPaginas(JSON.parse(data));
    } catch {
      return [];
    }

  }

  getRol(): string | null {
    const rol = this.obtenerStorageConSesion().getItem(this.roleKey);
    return rol ? rol.trim() : null;
  }

  private obtenerStorageConSesion(): Storage {
    if (localStorage.getItem(this.tokenKey)) {
      return localStorage;
    }
    return sessionStorage;
  }

  private limpiarCredenciales(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.pagesKey);
    localStorage.removeItem(this.userKey);
    localStorage.removeItem(this.roleKey);
    sessionStorage.removeItem(this.tokenKey);
    sessionStorage.removeItem(this.pagesKey);
    sessionStorage.removeItem(this.userKey);
    sessionStorage.removeItem(this.roleKey);
  }

  private normalizarPaginas(paginas: any): any[] {
    if (!Array.isArray(paginas)) {
      return [];
    }

    return paginas
      .map((pagina: any) => {
        if (Array.isArray(pagina)) {
          const [ruta, ver, crear, editar, eliminar, tiene_permiso] = pagina;

          return {
            ruta: String(ruta ?? ''),
            tiene_permiso: Boolean(tiene_permiso ?? ver),
            ver: Boolean(ver),
            crear: Boolean(crear),
            editar: Boolean(editar),
            eliminar: Boolean(eliminar)
          };
        }

        if (pagina && typeof pagina === 'object') {
          return {
            ...pagina,
            ruta: String(pagina.ruta ?? pagina.path ?? ''),
            tiene_permiso: Boolean(
              pagina.tiene_permiso ?? pagina.permiso ?? pagina.ver
            ),
            ver: Boolean(pagina.ver ?? pagina.tiene_permiso ?? pagina.permiso),
            crear: Boolean(pagina.crear),
            editar: Boolean(pagina.editar),
            eliminar: Boolean(pagina.eliminar)
          };
        }

        return null;
      })
      .filter((pagina: any) => pagina?.ruta);
  }


  private handleError(error: HttpErrorResponse) {

    let mensaje = "Error desconocido";

    if (error.error?.detail) {
      mensaje = error.error.detail;
    }

    return throwError(() => mensaje);
  }

}
