import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class UsuariosService {

  private api = environment.api.usuariosBaseUrl;
  private personalApi = environment.api.personalBaseUrl;

  constructor(private http: HttpClient) {}

  // ========================
  // GRADOS
  // ========================

  getGrados(): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/grados`);
  }

  // ========================
  // DIVISIONES
  // ========================

  getDivisiones(): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/divisiones`);
  }

  // ========================
  // BRIGADAS
  // ========================

  getBrigadas(division:number): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/brigadas/${division}`);
  }

  // ========================
  // BATALLONES
  // ========================

  getBatallones(brigada:number): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/batallones/${brigada}`);
  }

  // ========================
  // ROLES
  // ========================

  getRoles(): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/roles`);
  }

  // ========================
  // PAGINAS
  // ========================

  getPaginas(): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/paginas`);
  }

  getPersonalRegistros(): Observable<any[]> {
    return this.http.get<any[]>(`${this.personalApi}/personal/registros`);
  }

  getPersonalDetalle(id: number | string): Observable<any> {
    return this.http.get<any>(`${this.personalApi}/personal/registros/${id}`);
  }

  getAutofillUsuario(cc: number | string): Observable<any> {
    return this.http.get<any>(`${this.api}/usuarios/autofill/${cc}`);
  }

  // ========================
  // CREAR USUARIO
  // ========================

  crearUsuario(data:FormData): Observable<any> {
    return this.http.post(`${this.api}/usuarios`, data);
  }

  // ========================
  // LISTAR USUARIOS
  // ========================

  getUsuarios(): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/usuarios`);
  }
  obtenerUsuarios(){
    return this.http.get<any[]>(this.api + "/usuarios/permisos");
  }
  // ========================
// ACTUALIZAR USUARIO
// ========================

actualizarUsuario(id:number, data:FormData): Observable<any> {
  return this.http.put(`${this.api}/usuarios/${id}`, data);
}
// ========================
// ELIMINAR USUARIO
// ========================

eliminarUsuario(id:number){
  return this.http.delete(`${this.api}/usuarios/${id}`);
}
}
