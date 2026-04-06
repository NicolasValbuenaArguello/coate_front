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

export interface MedallaPayload {
  nombre: string;
  fecha_adquisicion?: string;
  descripcion?: string;
}

export interface PersonalCursoDetalle {
  id?: number;
  curso_id?: number;
  nombre: string;
  descripcion?: string;
  fecha_inicio?: string;
  fecha_fin?: string;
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
  id_grado?: number;
  grado: string;
  abreviatura_grado?: string;
  apellidos_nombres: string;
  cc: number;
  relacion_mando?: string;
  ciclo?: string;
  actividad?: string;
  ubicacion?: string;
  cargo_especialidad?: string;
  sexo?: string;
  telefono?: string;
  rh?: string;
  contacto_emergencia?: string;
  telefono_emergencia?: string;
  parentesco?: string;
  nivel_unidad: string;
  unidad_usuario: string;
  fecha_inicio_novedad?: string;
  fecha_termino_novedad?: string;
  estado_civil?: string;
  escolaridad?: string;
  correo_personal?: string;
  correo_institucional?: string;
  actitud_psicofisica?: string;
  porcentaje_discapacidad?: number;
  usuario_ingreso?: string;
  fecha_creacion: string;
  total_hijos?: number;
  total_cursos?: number;
  total_fotos?: number;
}

export interface FotoPersonalCarrusel {
  id_foto: number;
  foto: string | null;
  foto_path: string | null;
  fecha_subida: string | null;
  id_personal_novedad: number;
  nombre: string;
  cargo_especialidad: string | null;
  unidad_usuario: string | null;
}

export interface PersonalNovedadDetalle extends PersonalNovedadResumen {
  sexo?: string;
  telefono?: string;
  rh?: string;
  contacto_emergencia?: string;
  telefono_emergencia?: string;
  parentesco?: string;
  estado_civil?: string;
  escolaridad?: string;
  correo_personal?: string;
  correo_institucional?: string;
  actitud_psicofisica?: string;
  porcentaje_discapacidad?: number;
  usuario_ingreso?: string;
  hijos?: HijoPayload[];
  cursos?: PersonalCursoDetalle[];
  medallas?: MedallaPayload[];
}

@Injectable({
  providedIn: 'root'
})
export class PersonalNovedadesService {
  private readonly api = environment.api.personalBaseUrl;
  private readonly personalNovedadesEndpoint = `${this.api}/personal`;
  private readonly personalRegistrosEndpoint = `${this.api}/personal/registros`;
  private readonly personalCarruselEndpoint = `${this.api}/personal/carrusel`;

  constructor(private http: HttpClient) {}

  getGrados(): Observable<Grado[]> {
    return this.http.get<Grado[]>(`${this.api}/grados`);
  }

  crearGrado(data: Partial<Grado>): Observable<any> {
    const formData = new FormData();
    formData.append('nombre', String(data.nombre ?? '').trim());
    formData.append('abreviatura', String(data.abreviatura ?? '').trim());
    formData.append('nivel', String(data.nivel ?? '0'));

    return this.http.post(`${this.api}/grados`, formData);
  }

  getUnidades(): Observable<Unidad[]> {
    return this.http.get<Unidad[]>(`${this.api}/unidades`);
  }

  crearUnidad(data: Partial<Unidad>): Observable<any> {
    const formData = new FormData();
    formData.append('sigla', String(data.sigla ?? '').trim());
    formData.append('nombre', String(data.nombre ?? '').trim());
    formData.append('nivel', String(data.nivel ?? '').trim());

    return this.http.post(`${this.api}/unidades`, formData);
  }

  getCursosCombate(): Observable<CursoCombate[]> {
    return this.http.get<CursoCombate[]>(`${this.api}/cursos-combate`);
  }

  crearCursoCombate(data: Partial<CursoCombate>): Observable<any> {
    const formData = new FormData();
    formData.append('nombre', String(data.nombre ?? '').trim());
    formData.append('descripcion', String(data.descripcion ?? '').trim());

    return this.http.post(`${this.api}/cursos-combate`, formData);
  }

  getPersonalNovedades(): Observable<PersonalNovedadResumen[]> {
    return this.http.get<PersonalNovedadResumen[]>(this.personalRegistrosEndpoint);
  }

  getFotosPersonal(): Observable<FotoPersonalCarrusel[]> {
    return this.http.get<FotoPersonalCarrusel[]>(this.personalCarruselEndpoint);
  }

  getPersonalNovedadDetalle(id: number): Observable<PersonalNovedadDetalle> {
    return this.http.get<PersonalNovedadDetalle>(`${this.personalRegistrosEndpoint}/${id}`);
  }

  crearPersonalNovedad(
    payload: PersonalNovedadPayload,
    cursosRelacionados: CursoCombate[],
    hijosRelacionados: HijoPayload[],
    medallasRelacionadas: MedallaPayload[],
    fotos: File[]
  ): Observable<any> {
    const formData = this.buildPersonalNovedadFormData(
      payload,
      cursosRelacionados,
      hijosRelacionados,
      medallasRelacionadas,
      fotos
    );

    return this.http.post(this.personalNovedadesEndpoint, formData);
  }

  private buildPersonalNovedadFormData(
    payload: PersonalNovedadPayload,
    cursosRelacionados: CursoCombate[],
    hijosRelacionados: HijoPayload[],
    medallasRelacionadas: MedallaPayload[],
    fotos: File[]
  ): FormData {
    const formData = new FormData();

    Object.entries(payload).forEach(([key, value]) => {
      formData.append(key, value === null || value === undefined ? '' : String(value));
    });

    formData.append('cursos_json', JSON.stringify(cursosRelacionados));
    formData.append('hijos_json', JSON.stringify(hijosRelacionados));
    formData.append('medallas_json', JSON.stringify(medallasRelacionadas));

    fotos.forEach((foto) => {
      formData.append('fotos', foto, foto.name);
    });

    return formData;
  }
}
