import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';

export interface ApiUnidad {
  id: number;
  sigla: string;
  nombre: string;
}

@Injectable({
  providedIn: 'root'
})
export class UnidadesService {
  private readonly api = environment.api.configuracionBaseUrl;

  constructor(private http: HttpClient) {}

  getUnidades(): Observable<ApiUnidad[]> {
    return this.http.get<ApiUnidad[]>(`${this.api}/unidades`);
  }

  crearUnidad(data: FormData): Observable<any> {
    return this.http.post(`${this.api}/unidades`, data);
  }

  actualizarUnidad(id: number, data: FormData): Observable<any> {
    return this.http.put(`${this.api}/unidades/${id}`, data);
  }
}
