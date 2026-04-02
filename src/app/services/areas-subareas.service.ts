import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export interface ApiArea {
  id: number;
  nombre: string;
  descripcion?: string;
}

export interface ApiSubarea {
  id: number;
  nombre: string;
  descripcion?: string;
  area_id: number;
  area?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AreasSubareasService {
  private readonly api = environment.api.areasBaseUrl;

  constructor(private http: HttpClient) {}

  getAreas(): Observable<ApiArea[]> {
    return this.http.get<ApiArea[]>(`${this.api}/areas`);
  }

  getSubareas(): Observable<ApiSubarea[]> {
    return this.http.get<ApiSubarea[]>(`${this.api}/subareas`);
  }

  getSubareasPorArea(areaId: number): Observable<ApiSubarea[]> {
    return this.http.get<ApiSubarea[]>(`${this.api}/subareas/${areaId}`);
  }

  crearArea(data: FormData): Observable<any> {
    return this.http.post(`${this.api}/areas`, data);
  }

  actualizarArea(id: number, data: FormData): Observable<any> {
    return this.http.put(`${this.api}/areas/${id}`, data);
  }

  eliminarArea(id: number): Observable<any> {
    return this.http.delete(`${this.api}/areas/${id}`);
  }

  crearSubarea(data: FormData): Observable<any> {
    return this.http.post(`${this.api}/subareas`, data);
  }

  actualizarSubarea(id: number, data: FormData): Observable<any> {
    return this.http.put(`${this.api}/subareas/${id}`, data);
  }

  eliminarSubarea(id: number): Observable<any> {
    return this.http.delete(`${this.api}/subareas/${id}`);
  }
}
