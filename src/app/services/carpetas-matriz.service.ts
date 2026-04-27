import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';

export interface CarpetaMatrizItem {
  id: number | string;
  nombre: string;
  ruta: string;
  descripcion: string;
  estado: boolean;
  creadoEn: string | null;
}

export interface ExploradorNodo {
  id: number | string;
  nombre: string;
  ruta: string;
  tipo: 'carpeta' | 'documento' | 'subcarpeta';
  descripcion?: string;
  estado?: boolean;
  url?: string | null;
  tamanoBytes?: number | null;
  nivel: number;
  hijos: ExploradorNodo[];
}

export interface CrearCarpetaMatrizPayload {
  nombre: string;
  descripcion?: string;
  estado: boolean;
}

interface CarpetaListadoApi {
  id?: number | string;
  nombre?: string;
  ruta?: string;
  descripcion?: string | null;
  estado?: boolean | null;
  creado_en?: string | null;
}

interface CarpetaArbolApi {
  id?: number | string;
  nombre?: string;
  ruta?: string;
  descripcion?: string | null;
  estado?: boolean | null;
  documentos?: DocumentoApi[] | null;
}

interface DocumentoApi {
  id?: number | string;
  nombre?: string;
  ruta?: string;
  subcarpetas?: SubcarpetaApi[] | null;
}

interface SubcarpetaApi {
  id?: number | string;
  nombre?: string;
  ruta?: string;
}

interface CrearCarpetaResponseApi {
  mensaje?: string;
  id?: number | string;
  estado?: boolean;
  ruta?: string;
  ruta_fisica?: string;
}

interface DirectorioMatrizApi {
  nombre?: string;
  ruta_relativa?: string;
  carpetas?: DirectorioMatrizApi[] | null;
  archivos?: ArchivoMatrizApi[] | null;
}

interface ArchivoMatrizApi {
  nombre?: string;
  ruta_relativa?: string;
  url?: string;
  tamano_bytes?: number;
}

@Injectable({
  providedIn: 'root'
})
export class CarpetasMatrizService {
  private readonly api = environment.api.documentosBaseUrl;
  private readonly archivosApi = environment.api.filesBaseUrl.replace(/\/files\/?$/, '');

  constructor(private http: HttpClient) {}

  getCarpetas(): Observable<CarpetaMatrizItem[]> {
    return this.http.get<CarpetaListadoApi[]>(`${this.api}/carpetas`).pipe(
      map((response) => (Array.isArray(response) ? response : []).map((item) => this.normalizarListado(item)))
    );
  }

  getArbolCarpetas(): Observable<ExploradorNodo[]> {
    return this.http.get<CarpetaArbolApi[]>(`${this.api}/carpetas/arbol`).pipe(
      map((response) => (Array.isArray(response) ? response : []).map((item, index) => this.normalizarCarpetaNodo(item, 0, index)))
    );
  }

  getArbolFisicoMatriz(): Observable<ExploradorNodo[]> {
    return this.http.get<DirectorioMatrizApi>(`${this.archivosApi}/api/matriz/contenido`).pipe(
      map((response) => this.normalizarDirectorioRaiz(response))
    );
  }

  crearCarpeta(payload: CrearCarpetaMatrizPayload): Observable<CrearCarpetaResponseApi> {
    const formData = new FormData();
    formData.append('nombre', payload.nombre);
    formData.append('descripcion', payload.descripcion ?? '');
    formData.append('estado', String(payload.estado));

    return this.http.post<CrearCarpetaResponseApi>(`${this.api}/carpetas`, formData);
  }

  private normalizarListado(item: CarpetaListadoApi | null | undefined): CarpetaMatrizItem {
    return {
      id: item?.id ?? crypto.randomUUID(),
      nombre: String(item?.nombre ?? 'Sin nombre'),
      ruta: String(item?.ruta ?? ''),
      descripcion: String(item?.descripcion ?? ''),
      estado: item?.estado ?? true,
      creadoEn: item?.creado_en ?? null
    };
  }

  private normalizarCarpetaNodo(item: CarpetaArbolApi | null | undefined, nivel: number, fallbackId: number): ExploradorNodo {
    return {
      id: item?.id ?? `carpeta-${nivel}-${fallbackId}`,
      nombre: String(item?.nombre ?? 'Carpeta sin nombre'),
      ruta: String(item?.ruta ?? ''),
      tipo: 'carpeta',
      descripcion: String(item?.descripcion ?? ''),
      estado: item?.estado ?? true,
      nivel,
      hijos: (Array.isArray(item?.documentos) ? item?.documentos : []).map((documento, index) =>
        this.normalizarDocumentoNodo(documento, nivel + 1, index)
      )
    };
  }

  private normalizarDocumentoNodo(item: DocumentoApi | null | undefined, nivel: number, fallbackId: number): ExploradorNodo {
    return {
      id: item?.id ?? `documento-${nivel}-${fallbackId}`,
      nombre: String(item?.nombre ?? 'Documento sin nombre'),
      ruta: String(item?.ruta ?? ''),
      tipo: 'documento',
      nivel,
      hijos: (Array.isArray(item?.subcarpetas) ? item?.subcarpetas : []).map((subcarpeta, index) =>
        this.normalizarSubcarpetaNodo(subcarpeta, nivel + 1, index)
      )
    };
  }

  private normalizarSubcarpetaNodo(item: SubcarpetaApi | null | undefined, nivel: number, fallbackId: number): ExploradorNodo {
    return {
      id: item?.id ?? `subcarpeta-${nivel}-${fallbackId}`,
      nombre: String(item?.nombre ?? 'Subcarpeta sin nombre'),
      ruta: String(item?.ruta ?? ''),
      tipo: 'subcarpeta',
      nivel,
      hijos: []
    };
  }

  private normalizarDirectorioRaiz(item: DirectorioMatrizApi | null | undefined): ExploradorNodo[] {
    const carpetas = Array.isArray(item?.carpetas) ? item?.carpetas : [];
    const archivos = Array.isArray(item?.archivos) ? item?.archivos : [];

    return [
      ...carpetas.map((carpeta, index) => this.normalizarDirectorioNodo(carpeta, 0, index, 'carpeta')),
      ...archivos.map((archivo, index) => this.normalizarArchivoNodo(archivo, 0, index))
    ];
  }

  private normalizarDirectorioNodo(
    item: DirectorioMatrizApi | null | undefined,
    nivel: number,
    fallbackId: number,
    tipo: 'carpeta' | 'subcarpeta'
  ): ExploradorNodo {
    const carpetas = Array.isArray(item?.carpetas) ? item?.carpetas : [];
    const archivos = Array.isArray(item?.archivos) ? item?.archivos : [];

    return {
      id: item?.ruta_relativa ?? `${tipo}-${nivel}-${fallbackId}`,
      nombre: String(item?.nombre ?? (tipo === 'carpeta' ? 'Carpeta sin nombre' : 'Subcarpeta sin nombre')),
      ruta: String(item?.ruta_relativa ?? ''),
      tipo,
      nivel,
      hijos: [
        ...carpetas.map((carpeta, index) => this.normalizarDirectorioNodo(carpeta, nivel + 1, index, 'subcarpeta')),
        ...archivos.map((archivo, index) => this.normalizarArchivoNodo(archivo, nivel + 1, index))
      ]
    };
  }

  private normalizarArchivoNodo(item: ArchivoMatrizApi | null | undefined, nivel: number, fallbackId: number): ExploradorNodo {
    return {
      id: item?.ruta_relativa ?? `documento-fisico-${nivel}-${fallbackId}`,
      nombre: String(item?.nombre ?? 'Documento sin nombre'),
      ruta: String(item?.ruta_relativa ?? ''),
      tipo: 'documento',
      url: item?.url ?? null,
      tamanoBytes: item?.tamano_bytes ?? null,
      nivel,
      hijos: []
    };
  }
}
