import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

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
  tipoDocumento: string;
  tabla: string;
  existeRegistro: boolean;
  valorDocumento: boolean | null;
  fechaDocumento: string | null;
  estadoDocumento: string | null;
  documento: string | null;
  unidadUsuarioFinal: string | null;
  archivos: SoporteProyectoArchivo[];
}

export interface SoporteProyectoArchivo {
  nombre: string;
  ruta: string | null;
  url: string | null;
}

export interface SoporteProyectoPayload {
  tipoDocumento: string;
  tabla?: string;
  fechaDocumento?: string | null;
  estadoDocumento?: string | null;
  valorDocumento?: boolean | null;
  unidadUsuarioFinal?: string | null;
  archivo?: File | null;
}

interface DocumentoProyectoApi {
  tipo_documento?: string;
  tipoDocumento?: string;
  tabla?: string;
  existe_registro?: boolean | null;
  existeRegistro?: boolean | null;
  registro_existe?: boolean | null;
  fecha_documento?: string | null;
  fechaDocumento?: string | null;
  estado_documento?: string | null;
  estadoDocumento?: string | null;
  valor_documento?: boolean | null;
  valorDocumento?: boolean | null;
  documento?: string | null;
  ruta_documento?: string | null;
  archivo?: string | null;
  documento_url?: string | null;
  url_documento?: string | null;
  unidad_usuario_final?: string | null;
  unidadUsuarioFinal?: string | null;
  archivos_subcarpeta?: Array<{
    nombre?: string;
    ruta?: string | null;
    url?: string | null;
  }> | null;
}

interface ListarDocumentosProyectoResponse {
  proyecto_id: number;
  documentos?: DocumentoProyectoApi[] | Record<string, DocumentoProyectoApi>;
  [key: string]: unknown;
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
  url_documento_entrega?: string | null;
  estado_documento_entrega: string | null;
}

interface ListarActividadesProyectoResponse {
  proyecto_id: number;
  total: number;
  actividades: ActividadProyectoItem[];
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
  documentos_evidencia?: TrlDocumentoEvidencia[];
  observaciones: string | null;
  estado_docuemento_entrega: string | null;
}

export interface TrlDocumentoEvidencia {
  nombre: string;
  ruta: string | null;
  url: string | null;
}

interface ListarTablaTrlResponse {
  proyecto_id?: number;
  total?: number;
  registros?: TrlRegistroItem[];
}

interface GuardarTablaTrlResponse {
  mensaje?: string;
  registro?: TrlRegistroItem;
}

export interface TrlRegistroPayload {
  trl: number;
  numero_orden?: number | null;
  pregunta_trl: string;
  cumple_trl?: boolean;
  observaciones?: string;
  estado_docuemento_entrega?: string;
  documento_evidencia?: File | File[] | null;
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
    return this.http
      .get<ListarDocumentosProyectoResponse | Record<string, DocumentoProyectoApi>>(`${this.api}/proyectos/${proyectoId}/documentos`)
      .pipe(map((response) => this.normalizarDocumentosProyecto(response)));
  }

  crearDocumentoSoporte(proyectoId: number, payload: SoporteProyectoPayload): Observable<any> {
    const formData = new FormData();
    this.agregarCamposDocumento(formData, payload);

    return this.http.post(this.construirRutaDocumento(proyectoId, payload.tipoDocumento), formData);
  }

  actualizarDocumentoSoporte(proyectoId: number, payload: SoporteProyectoPayload): Observable<any> {
    const formData = new FormData();
    this.agregarCamposDocumento(formData, payload);

    return this.http.put(this.construirRutaDocumento(proyectoId, payload.tipoDocumento), formData);
  }

  eliminarDocumentoSoporte(proyectoId: number, tipoDocumento: string): Observable<any> {
    return this.http.delete(this.construirRutaDocumento(proyectoId, tipoDocumento));
  }

  guardarDocumentacionSoporte(proyectoId: number, payload: SoporteProyectoPayload, existeRegistro = false): Observable<any> {
    if (existeRegistro) {
      return this.actualizarDocumentoSoporte(proyectoId, payload);
    }

    return this.crearDocumentoSoporte(proyectoId, payload);
  }

  private agregarCamposDocumento(formData: FormData, payload: SoporteProyectoPayload): void {
    if (payload.fechaDocumento) {
      formData.append('fecha_documento', payload.fechaDocumento);
    }

    if (payload.estadoDocumento) {
      formData.append('estado_documento', payload.estadoDocumento);
    }

    if (payload.valorDocumento !== null && payload.valorDocumento !== undefined) {
      formData.append('valor_documento', String(payload.valorDocumento));
    }

    if (payload.unidadUsuarioFinal) {
      formData.append('unidad_usuario_final', payload.unidadUsuarioFinal);
    }

    if (payload.archivo) {
      formData.append('archivo', payload.archivo);
    }
  }

  private construirRutaDocumento(proyectoId: number, tipoDocumento: string): string {
    return `${this.api}/proyectos/${proyectoId}/documentos/${encodeURIComponent(tipoDocumento.trim())}`;
  }

  listarActividadesProyecto(proyectoId: number): Observable<ActividadProyectoItem[]> {
    return this.http
      .get<ListarActividadesProyectoResponse | ActividadProyectoItem[]>(`${this.api}/proyectos/${proyectoId}/actividades`)
      .pipe(map((response) => this.normalizarActividadesProyecto(response)));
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
      formData.append('archivo', payload.documento_entrega);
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
      formData.append('archivo', payload.documento_entrega);
    }

    return this.http.put(`${this.api}/proyectos/${proyectoId}/actividades/${actividadId}`, formData);
  }

  listarTablaTrl(proyectoId: number): Observable<TrlRegistroItem[]> {
    return this.http
      .get<ListarTablaTrlResponse | TrlRegistroItem[]>(`${this.api}/proyectos/${proyectoId}/trl`)
      .pipe(map((response) => this.normalizarRespuestaTablaTrl(response)));
  }

  obtenerRegistroTrl(proyectoId: number, trlId: number): Observable<TrlRegistroItem> {
    return this.http.get<TrlRegistroItem>(`${this.api}/proyectos/${proyectoId}/trl/${trlId}`);
  }

  crearRegistroTrl(proyectoId: number, payload: TrlRegistroPayload): Observable<GuardarTablaTrlResponse> {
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

    this.agregarArchivosTrl(formData, payload.documento_evidencia);

    return this.http.post(`${this.api}/proyectos/${proyectoId}/trl`, formData);
  }

  actualizarRegistroTrl(proyectoId: number, trlId: number, payload: TrlRegistroPayload): Observable<GuardarTablaTrlResponse> {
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

    this.agregarArchivosTrl(formData, payload.documento_evidencia);

    return this.http.put(`${this.api}/proyectos/${proyectoId}/trl/${trlId}`, formData);
  }

  eliminarRegistroTrl(proyectoId: number, trlId: number): Observable<any> {
    return this.http.delete(`${this.api}/proyectos/${proyectoId}/trl/${trlId}`);
  }

  private agregarArchivosTrl(formData: FormData, archivos: File | File[] | null | undefined): void {
    if (!archivos) {
      return;
    }

    const lista = Array.isArray(archivos) ? archivos : [archivos];
    lista.forEach((archivo) => {
      formData.append('documentos_evidencia', archivo);
    });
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

  private normalizarActividadesProyecto(
    response: ListarActividadesProyectoResponse | ActividadProyectoItem[] | null | undefined
  ): ActividadProyectoItem[] {
    if (Array.isArray(response)) {
      return response;
    }

    if (Array.isArray(response?.actividades)) {
      return response.actividades;
    }

    return [];
  }

  private normalizarRespuestaTablaTrl(response: ListarTablaTrlResponse | TrlRegistroItem[] | null | undefined): TrlRegistroItem[] {
    if (Array.isArray(response)) {
      return response;
    }

    if (Array.isArray(response?.registros)) {
      return response.registros;
    }

    return [];
  }

  private normalizarDocumentosProyecto(
    response: ListarDocumentosProyectoResponse | Record<string, DocumentoProyectoApi> | null | undefined
  ): SoporteProyectoRegistro[] {
    const documentos = this.extraerDocumentosProyecto(response);

    return documentos
      .map((documento) => this.normalizarDocumentoProyecto(documento))
      .filter((documento): documento is SoporteProyectoRegistro => !!documento.tipoDocumento || !!documento.tabla);
  }

  private normalizarDocumentoProyecto(documento: DocumentoProyectoApi | null | undefined): SoporteProyectoRegistro {
    const archivos = this.normalizarArchivosDocumento(documento);
    const archivoSubcarpeta = archivos[0] ?? null;

    return {
      tipoDocumento: String(documento?.tipo_documento ?? documento?.tipoDocumento ?? documento?.tabla ?? '').trim(),
      tabla: String(documento?.tabla ?? documento?.tipo_documento ?? documento?.tipoDocumento ?? '').trim(),
      existeRegistro: this.normalizarExisteRegistro(documento),
      valorDocumento: documento?.valor_documento ?? documento?.valorDocumento ?? null,
      fechaDocumento: documento?.fecha_documento ?? documento?.fechaDocumento ?? null,
      estadoDocumento: documento?.estado_documento ?? documento?.estadoDocumento ?? null,
      documento:
        documento?.documento ??
        documento?.ruta_documento ??
        documento?.archivo ??
        documento?.documento_url ??
        documento?.url_documento ??
        archivoSubcarpeta?.url ??
        archivoSubcarpeta?.ruta ??
        null,
      unidadUsuarioFinal: documento?.unidad_usuario_final ?? documento?.unidadUsuarioFinal ?? null,
      archivos
    };
  }

  private normalizarArchivosDocumento(documento: DocumentoProyectoApi | null | undefined): SoporteProyectoArchivo[] {
    const archivosSubcarpeta = Array.isArray(documento?.archivos_subcarpeta) ? documento.archivos_subcarpeta : [];
    const archivos = archivosSubcarpeta
      .map((archivo) => ({
        nombre: String(archivo?.nombre ?? '').trim(),
        ruta: archivo?.ruta ?? null,
        url: archivo?.url ?? null
      }))
      .filter((archivo) => !!archivo.nombre || !!archivo.ruta || !!archivo.url);

    if (archivos.length > 0) {
      return archivos;
    }

    const documentoPrincipal =
      documento?.documento ??
      documento?.ruta_documento ??
      documento?.archivo ??
      documento?.documento_url ??
      documento?.url_documento ??
      null;

    if (!documentoPrincipal) {
      return [];
    }

    const nombre = String(documentoPrincipal).split('/').pop() || String(documentoPrincipal);

    return [
      {
        nombre,
        ruta: documento?.ruta_documento ?? documento?.archivo ?? documento?.documento ?? null,
        url: documento?.url_documento ?? documento?.documento_url ?? null
      }
    ];
  }

  private extraerDocumentosProyecto(
    response: ListarDocumentosProyectoResponse | Record<string, DocumentoProyectoApi> | null | undefined
  ): DocumentoProyectoApi[] {
    if (!response || typeof response !== 'object') {
      return [];
    }

    const documentos = 'documentos' in response ? response.documentos : response;

    if (Array.isArray(documentos)) {
      return documentos;
    }

    if (documentos && typeof documentos === 'object') {
      return Object.values(documentos as Record<string, DocumentoProyectoApi>);
    }

    return [];
  }

  private normalizarExisteRegistro(documento: DocumentoProyectoApi | null | undefined): boolean {
    const existeRegistro = documento?.existe_registro ?? documento?.existeRegistro ?? documento?.registro_existe;

    if (typeof existeRegistro === 'boolean') {
      return existeRegistro;
    }

    return !!(
      documento?.documento ??
      documento?.ruta_documento ??
      documento?.archivo ??
      documento?.documento_url ??
      documento?.url_documento ??
      documento?.fecha_documento ??
      documento?.fechaDocumento ??
      documento?.estado_documento ??
      documento?.estadoDocumento ??
      documento?.valor_documento ??
      documento?.valorDocumento ??
      documento?.unidad_usuario_final ??
      documento?.unidadUsuarioFinal ??
      (Array.isArray(documento?.archivos_subcarpeta) && documento.archivos_subcarpeta.length > 0)
    );
  }
}
