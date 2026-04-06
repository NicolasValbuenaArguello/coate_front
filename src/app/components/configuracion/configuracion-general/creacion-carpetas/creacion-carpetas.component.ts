import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';

import {
  CarpetaMatrizItem,
  CarpetasMatrizService,
  ExploradorNodo
} from '../../../../services/carpetas-matriz.service';

@Component({
  selector: 'app-creacion-carpetas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './creacion-carpetas.component.html',
  styleUrls: ['./creacion-carpetas.component.css']
})
export class CreacionCarpetasComponent implements OnInit {
  readonly form;

  carpetas: CarpetaMatrizItem[] = [];
  arbol: ExploradorNodo[] = [];
  nodosExpandidos = new Set<string>();
  nodoSeleccionado: string | null = null;
  cargando = false;
  guardando = false;
  errorCarga = '';
  errorGuardado = '';
  exitoGuardado = '';

  constructor(
    private fb: FormBuilder,
    private carpetasMatrizService: CarpetasMatrizService
  ) {
    this.form = this.fb.group({
      nombre: ['', [Validators.required, Validators.maxLength(150)]],
      descripcion: ['', [Validators.maxLength(500)]],
      estado: [true, [Validators.required]]
    });
  }

  ngOnInit(): void {
    this.cargarEstructura();
  }

  get totalCarpetas(): number {
    return this.contarPorTipo(this.arbol, 'carpeta');
  }

  get totalDocumentos(): number {
    return this.contarPorTipo(this.arbol, 'documento');
  }

  get totalSubcarpetas(): number {
    return this.contarPorTipo(this.arbol, 'subcarpeta');
  }

  get profundidadMaxima(): number {
    return this.obtenerProfundidadMaxima(this.arbol);
  }

  cargarEstructura(): void {
    this.cargando = true;
    this.errorCarga = '';

    forkJoin({
      carpetas: this.carpetasMatrizService.getCarpetas(),
      arbol: this.carpetasMatrizService.getArbolCarpetas()
    }).subscribe({
      next: ({ carpetas, arbol }) => {
        this.carpetas = carpetas;
        this.arbol = arbol;
        this.inicializarExpansion(arbol);
        this.cargando = false;
      },
      error: (error: HttpErrorResponse) => {
        this.cargando = false;
        this.carpetas = [];
        this.arbol = [];
        this.errorCarga = this.obtenerMensajeError(
          error,
          'No se pudo cargar la estructura documental del servidor 8004.'
        );
      }
    });
  }

  crearCarpeta(): void {
    this.errorGuardado = '';
    this.exitoGuardado = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.guardando = true;

    this.carpetasMatrizService.crearCarpeta({
      nombre: String(raw.nombre || '').trim(),
      descripcion: String(raw.descripcion || '').trim(),
      estado: !!raw.estado
    }).subscribe({
      next: () => {
        this.guardando = false;
        this.exitoGuardado = 'Carpeta matriz creada correctamente en base de datos y disco.';
        this.form.reset({
          nombre: '',
          descripcion: '',
          estado: true
        });
        this.cargarEstructura();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando = false;
        this.errorGuardado = this.obtenerMensajeError(
          error,
          'No se pudo crear la carpeta matriz.'
        );
      }
    });
  }

  campoInvalido(nombre: 'nombre' | 'descripcion'): boolean {
    const control = this.form.get(nombre);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  trackByNodo(_: number, item: ExploradorNodo | CarpetaMatrizItem): number | string {
    return item.id;
  }

  claveNodo(nodo: ExploradorNodo): string {
    return `${nodo.tipo}-${nodo.id}`;
  }

  tieneHijos(nodo: ExploradorNodo): boolean {
    return nodo.hijos.length > 0;
  }

  estaExpandido(nodo: ExploradorNodo): boolean {
    return this.nodosExpandidos.has(this.claveNodo(nodo));
  }

  toggleNodo(nodo: ExploradorNodo): void {
    this.seleccionarNodo(nodo);

    if (!this.tieneHijos(nodo)) {
      return;
    }

    const clave = this.claveNodo(nodo);
    if (this.nodosExpandidos.has(clave)) {
      this.nodosExpandidos.delete(clave);
    } else {
      this.nodosExpandidos.add(clave);
    }

    this.nodosExpandidos = new Set(this.nodosExpandidos);
  }

  seleccionarNodo(nodo: ExploradorNodo): void {
    this.nodoSeleccionado = this.claveNodo(nodo);
  }

  esNodoSeleccionado(nodo: ExploradorNodo): boolean {
    return this.nodoSeleccionado === this.claveNodo(nodo);
  }

  etiquetaTipo(tipo: ExploradorNodo['tipo']): string {
    if (tipo === 'carpeta') {
      return 'Carpeta matriz';
    }

    if (tipo === 'documento') {
      return 'Documento';
    }

    return 'Subcarpeta';
  }

  formatearTextoArbol(valor: string | null | undefined): string {
    return String(valor || '')
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  formatearRutaArbol(valor: string | null | undefined): string {
    return this.formatearTextoArbol(valor);
  }

  formatearFecha(valor: string | null): string {
    if (!valor) {
      return 'Sin fecha registrada';
    }

    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) {
      return valor;
    }

    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(fecha);
  }

  private contarPorTipo(nodos: ExploradorNodo[], tipo: ExploradorNodo['tipo']): number {
    return nodos.reduce((total, nodo) => {
      const actual = nodo.tipo === tipo ? 1 : 0;
      return total + actual + this.contarPorTipo(nodo.hijos, tipo);
    }, 0);
  }

  private obtenerProfundidadMaxima(nodos: ExploradorNodo[]): number {
    if (!nodos.length) {
      return 0;
    }

    return Math.max(...nodos.map((nodo) => Math.max(nodo.nivel + 1, this.obtenerProfundidadMaxima(nodo.hijos))));
  }

  private inicializarExpansion(nodos: ExploradorNodo[]): void {
    this.nodosExpandidos = new Set();
    this.marcarExpansionInicial(nodos);
  }

  private marcarExpansionInicial(nodos: ExploradorNodo[]): void {
    nodos.forEach((nodo) => {
      if (this.tieneHijos(nodo) && nodo.nivel <= 1) {
        this.nodosExpandidos.add(this.claveNodo(nodo));
      }

      if (nodo.hijos.length) {
        this.marcarExpansionInicial(nodo.hijos);
      }
    });
  }

  private obtenerMensajeError(error: HttpErrorResponse, mensajeBase: string): string {
    const detalle = error?.error?.detail;

    if (typeof detalle === 'string' && detalle.trim()) {
      return detalle;
    }

    if (typeof error?.error?.mensaje === 'string' && error.error.mensaje.trim()) {
      return error.error.mensaje;
    }

    return mensajeBase;
  }
}
