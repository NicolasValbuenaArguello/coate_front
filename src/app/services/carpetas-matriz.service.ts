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

@Injectable({
  providedIn: 'root'
})
export class CarpetasMatrizService {
  private readonly api = environment.api.documentosBaseUrl;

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
}
