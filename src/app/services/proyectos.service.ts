import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export interface CrearProyectoPayload {
  unidad: string;
  numero_matricula: string;
  titulo: string;
  titulo_corto: string;
  investigador_principal: string;
  fecha_inicio?: string | null;
  objetivo_general?: string;
  id_area?: number | null;
  id_subarea?: number | null;
  enfoque_investigativo?: string;
  responsable_seguimiento?: string;
  proyeto_matriculado: boolean;
  proyecto_fase_formulacion: boolean;
  otras_iniciativas: boolean;
  trl?: number | null;
  tipo_proyecto?: string;
  resumen?: string;
  tiempo_ejecucion_meses?: number | null;
  identificacion_necesidad?: string;
  identificacion_usuario_final?: string;
  otro?: string;
  unidad_usuario_final?: string;
}

export interface ListarProyectosParams {
  numero_matricula?: string;
  titulo?: string;
  id_area?: number | null;
  id_subarea?: number | null;
  fecha_inicio_desde?: string;
  fecha_inicio_hasta?: string;
}

export interface ProyectoListadoItem {
  id: number;
  unidad: string;
  numero_matricula: string;
  titulo: string;
  titulo_corto: string;
  investigador_principal: string;
  fecha_inicio: string | null;
  id_area: number | null;
  area: string | null;
  id_subarea: number | null;
  subarea: string | null;
  trl: number | null;
  tipo_proyecto: string | null;
  presupuesto: number | null;
  usuario_creacion: string | null;
  unidad_usuario_final: string | null;
  creado_en: string;
}

export interface ProyectoDetalleResponse {
  id: number;
  unidad: string;
  numero_matricula: string;
  titulo: string;
  titulo_corto: string;
  investigador_principal: string;
  fecha_inicio: string | null;
  objetivo_general: string | null;
  id_area: number | null;
  area: string | null;
  id_subarea: number | null;
  subarea: string | null;
  enfoque_investigativo: string | null;
  responsable_seguimiento: string | null;
  proyeto_matriculado: boolean;
  proyecto_fase_formulacion: boolean;
  otras_iniciativas: boolean;
  trl: number | null;
  tipo_proyecto: string | null;
  resumen: string | null;
  tiempo_ejecucion_meses: number | null;
  identificacion_necesidad: string | null;
  identificacion_usuario_final: string | null;
  otro: string | null;
  usuario_creacion: string | null;
  unidad_usuario_final: string | null;
  creado_en: string;
}

export interface SoporteProyectoRegistro {
  modulo: string;
  tabla: string;
  habilitado: boolean;
  fecha: string | null;
  estado: string | null;
  documento: string | null;
}

export interface SoporteProyectoPayload {
  modulo: string;
  tabla: string;
  habilitado: boolean;
  fecha?: string | null;
  estado?: string;
  documento?: File | null;
}

export interface ActividadProyectoItem {
  id: number;
  proyecto_id: number;
  actividad: string;
  descripcion: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  estado: string | null;
  documento_entrega: string | null;
  estado_documento_entrega: string | null;
}

export interface CrearActividadProyectoPayload {
  actividad: string;
  descripcion?: string;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  estado?: string;
  estado_documento_entrega?: string;
  documento_entrega?: File | null;
}

export interface TrlRegistroItem {
  id: number;
  id_proyecto: number;
  trl: number;
  numero_orden: number | null;
  pregunta_trl: string;
  cumple_trl: boolean;
  documento_evidencia: string | null;
  observaciones: string | null;
  estado_docuemento_entrega: string | null;
}

export interface TrlRegistroPayload {
  trl: number;
  numero_orden?: number | null;
  pregunta_trl: string;
  cumple_trl?: boolean;
  observaciones?: string;
  estado_docuemento_entrega?: string;
  documento_evidencia?: File | null;
}

@Injectable({
  providedIn: 'root'
})
export class ProyectosService {
  private readonly api = environment.api.proyectosBaseUrl;

  constructor(private http: HttpClient) {}

  crearProyecto(payload: CrearProyectoPayload): Observable<any> {
    const formData = this.aFormData(payload);
    return this.http.post(`${this.api}/proyectos`, formData);
  }

  obtenerProyecto(id: number): Observable<ProyectoDetalleResponse> {
    return this.http.get<ProyectoDetalleResponse>(`${this.api}/proyectos/${id}`);
  }

  actualizarProyecto(id: number, payload: CrearProyectoPayload): Observable<any> {
    const formData = this.aFormData(payload);
    return this.http.put(`${this.api}/proyectos/${id}`, formData);
  }

  listarProyectos(params: ListarProyectosParams = {}): Observable<ProyectoListadoItem[]> {
    const query = new URLSearchParams();

    Object.entries(params).forEach(([clave, valor]) => {
      if (valor === null || valor === undefined || valor === '') {
        return;
      }

      query.set(clave, String(valor));
    });

    const queryString = query.toString();
    const url = queryString ? `${this.api}/proyectos?${queryString}` : `${this.api}/proyectos`;

    return this.http.get<ProyectoListadoItem[]>(url);
  }

  obtenerDocumentacionSoporte(proyectoId: number): Observable<SoporteProyectoRegistro[]> {
    return this.http.get<SoporteProyectoRegistro[]>(`${this.api}/proyectos/${proyectoId}/documentacion-soporte`);
  }

  guardarDocumentacionSoporte(proyectoId: number, payload: SoporteProyectoPayload): Observable<any> {
    const formData = new FormData();
    formData.append('modulo', payload.modulo);
    formData.append('tabla', payload.tabla);
    formData.append('habilitado', String(payload.habilitado));

    if (payload.fecha) {
      formData.append('fecha', payload.fecha);
    }

    if (payload.estado) {
      formData.append('estado', payload.estado);
    }

    if (payload.documento) {
      formData.append('documento', payload.documento);
    }

    return this.http.post(`${this.api}/proyectos/${proyectoId}/documentacion-soporte`, formData);
  }

  listarActividadesProyecto(proyectoId: number): Observable<ActividadProyectoItem[]> {
    return this.http.get<ActividadProyectoItem[]>(`${this.api}/proyectos/${proyectoId}/actividades`);
  }

  crearActividadProyecto(proyectoId: number, payload: CrearActividadProyectoPayload): Observable<any> {
    const formData = new FormData();
    formData.append('actividad', payload.actividad);

    if (payload.descripcion) {
      formData.append('descripcion', payload.descripcion);
    }

    if (payload.fecha_inicio) {
      formData.append('fecha_inicio', payload.fecha_inicio);
    }

    if (payload.fecha_fin) {
      formData.append('fecha_fin', payload.fecha_fin);
    }

    if (payload.estado) {
      formData.append('estado', payload.estado);
    }

    if (payload.estado_documento_entrega) {
      formData.append('estado_documento_entrega', payload.estado_documento_entrega);
    }

    if (payload.documento_entrega) {
      formData.append('documento_entrega', payload.documento_entrega);
    }

    return this.http.post(`${this.api}/proyectos/${proyectoId}/actividades`, formData);
  }

  actualizarActividadProyecto(proyectoId: number, actividadId: number, payload: CrearActividadProyectoPayload): Observable<any> {
    const formData = new FormData();
    formData.append('actividad', payload.actividad);

    if (payload.descripcion) {
      formData.append('descripcion', payload.descripcion);
    }

    if (payload.fecha_inicio) {
      formData.append('fecha_inicio', payload.fecha_inicio);
    }

    if (payload.fecha_fin) {
      formData.append('fecha_fin', payload.fecha_fin);
    }

    if (payload.estado) {
      formData.append('estado', payload.estado);
    }

    if (payload.estado_documento_entrega) {
      formData.append('estado_documento_entrega', payload.estado_documento_entrega);
    }

    if (payload.documento_entrega) {
      formData.append('documento_entrega', payload.documento_entrega);
    }

    return this.http.put(`${this.api}/proyectos/${proyectoId}/actividades/${actividadId}`, formData);
  }

  listarTablaTrl(proyectoId: number): Observable<TrlRegistroItem[]> {
    return this.http.get<TrlRegistroItem[]>(`${this.api}/proyectos/${proyectoId}/trl`);
  }

  crearRegistroTrl(proyectoId: number, payload: TrlRegistroPayload): Observable<any> {
    const formData = new FormData();
    formData.append('trl', String(payload.trl));
    formData.append('pregunta_trl', payload.pregunta_trl);
    formData.append('cumple_trl', String(!!payload.cumple_trl));

    if (payload.numero_orden !== null && payload.numero_orden !== undefined) {
      formData.append('numero_orden', String(payload.numero_orden));
    }

    if (payload.observaciones) {
      formData.append('observaciones', payload.observaciones);
    }

    if (payload.estado_docuemento_entrega) {
      formData.append('estado_docuemento_entrega', payload.estado_docuemento_entrega);
    }

    if (payload.documento_evidencia) {
      formData.append('documento_evidencia', payload.documento_evidencia);
    }

    return this.http.post(`${this.api}/proyectos/${proyectoId}/trl`, formData);
  }

  actualizarRegistroTrl(proyectoId: number, trlId: number, payload: TrlRegistroPayload): Observable<any> {
    const formData = new FormData();
    formData.append('trl', String(payload.trl));
    formData.append('pregunta_trl', payload.pregunta_trl);
    formData.append('cumple_trl', String(!!payload.cumple_trl));

    if (payload.numero_orden !== null && payload.numero_orden !== undefined) {
      formData.append('numero_orden', String(payload.numero_orden));
    }

    if (payload.observaciones) {
      formData.append('observaciones', payload.observaciones);
    }

    if (payload.estado_docuemento_entrega) {
      formData.append('estado_docuemento_entrega', payload.estado_docuemento_entrega);
    }

    if (payload.documento_evidencia) {
      formData.append('documento_evidencia', payload.documento_evidencia);
    }

    return this.http.put(`${this.api}/proyectos/${proyectoId}/trl/${trlId}`, formData);
  }

  private aFormData(payload: CrearProyectoPayload): FormData {
    const formData = new FormData();

    Object.entries(payload).forEach(([clave, valor]) => {
      if (valor === null || valor === undefined || valor === '') {
        return;
      }

      formData.append(clave, String(valor));
    });

    return formData;
  }
}
