import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export interface Grado {
  id: number;
  nombre: string;
  abreviatura?: string;
  nivel: number;
}

export interface Unidad {
  id: number;
  sigla: string;
  nombre: string;
  nivel: string;
}

export interface CursoCombate {
  id: number;
  nombre: string;
  descripcion?: string;
}

export interface HijoPayload {
  nombre_completo: string;
  fecha_nacimiento: string;
  grado_estudio?: string;
  edad?: number;
}

export interface PersonalNovedadPayload {
  id_grado: number | string;
  apellidos_nombres: string;
  cc: string;
  relacion_mando: string;
  ciclo: string;
  actividad: string;
  ubicacion: string;
  cargo_especialidad: string;
  sexo: string;
  telefono: string;
  rh: string;
  contacto_emergencia: string;
  telefono_emergencia: string;
  parentesco: string;
  fecha_inicio_novedad: string;
  fecha_termino_novedad: string;
  estado_civil: string;
  escolaridad: string;
  correo_personal: string;
  correo_institucional: string;
  actitud_psicofisica: string;
  porcentaje_discapacidad: number;
  usuario_ingreso: string;
  nivel_unidad: string;
  unidad_usuario: string;
}

export interface PersonalNovedadResumen {
  id: number;
  grado: string;
  apellidos_nombres: string;
  cc: number;
  nivel_unidad: string;
  unidad_usuario: string;
  fecha_creacion: string;
}

@Injectable({
  providedIn: 'root'
})
export class PersonalNovedadesService {
  private readonly api = environment.api.personalBaseUrl;

  constructor(private http: HttpClient) {}

  getGrados(): Observable<Grado[]> {
    return this.http.get<Grado[]>(`${this.api}/grados`);
  }

  crearGrado(data: Partial<Grado>): Observable<any> {
    return this.http.post(`${this.api}/grados`, data);
  }

  getUnidades(): Observable<Unidad[]> {
    return this.http.get<Unidad[]>(`${this.api}/unidades`);
  }

  crearUnidad(data: Partial<Unidad>): Observable<any> {
    return this.http.post(`${this.api}/unidades`, data);
  }

  getCursosCombate(): Observable<CursoCombate[]> {
    return this.http.get<CursoCombate[]>(`${this.api}/cursos-combate`);
  }

  crearCursoCombate(data: Partial<CursoCombate>): Observable<any> {
    return this.http.post(`${this.api}/cursos-combate`, data);
  }

  getPersonalNovedades(): Observable<PersonalNovedadResumen[]> {
    return this.http.get<PersonalNovedadResumen[]>(`${this.api}/personal-novedades`);
  }

  crearPersonalNovedad(data: FormData): Observable<any> {
    return this.http.post(`${this.api}/personal-novedades`, data);
  }
}
