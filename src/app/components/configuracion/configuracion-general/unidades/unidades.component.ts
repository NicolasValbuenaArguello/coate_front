import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  ApiUnidad,
  UnidadesService
} from '../../../../services/unidades.service';

interface Unidad {
  id: number;
  sigla: string;
  nombre: string;
}

@Component({
  selector: 'app-unidades',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './unidades.component.html',
  styleUrl: './unidades.component.css'
})
export class UnidadesComponent implements OnInit {
  unidades: Unidad[] = [];
  modalActivo = false;
  modoEdicion = false;
  cargando = false;
  guardando = false;
  errorCarga = '';
  errorGuardado = '';

  private unidadEditandoId: number | null = null;

  formularioUnidad = {
    sigla: '',
    nombre: ''
  };

  constructor(private unidadesService: UnidadesService) {}

  ngOnInit(): void {
    this.cargarUnidades();
  }

  get tituloModal(): string {
    return this.modoEdicion ? 'Editar unidad' : 'Crear nueva unidad';
  }

  get descripcionModal(): string {
    return this.modoEdicion
      ? 'Actualice la sigla y el nombre de la unidad seleccionada.'
      : 'Registre una nueva unidad con su sigla y nombre oficial.';
  }

  abrirModal(unidad?: Unidad): void {
    this.modalActivo = true;
    this.modoEdicion = !!unidad;
    this.errorGuardado = '';
    this.unidadEditandoId = unidad?.id ?? null;

    this.formularioUnidad = {
      sigla: unidad?.sigla ?? '',
      nombre: unidad?.nombre ?? ''
    };
  }

  editarUnidad(unidad: Unidad): void {
    this.abrirModal(unidad);
  }

  cerrarModal(): void {
    this.modalActivo = false;
    this.resetForm();
  }

  guardar(): void {
    if (this.guardando) {
      return;
    }

    const sigla = this.formularioUnidad.sigla.trim().toUpperCase();
    const nombre = this.formularioUnidad.nombre.trim();

    if (!sigla) {
      this.errorGuardado = 'La sigla es obligatoria.';
      return;
    }

    if (!nombre) {
      this.errorGuardado = 'El nombre es obligatorio.';
      return;
    }

    const formData = new FormData();
    formData.append('sigla', sigla);
    formData.append('nombre', nombre);

    this.guardando = true;
    this.errorGuardado = '';

    const request$ = this.modoEdicion && this.unidadEditandoId !== null
      ? this.unidadesService.actualizarUnidad(this.unidadEditandoId, formData)
      : this.unidadesService.crearUnidad(formData);

    request$.subscribe({
      next: () => {
        this.guardando = false;
        this.cerrarModal();
        this.cargarUnidades();
      },
      error: () => {
        this.guardando = false;
        this.errorGuardado = 'No se pudo guardar la unidad. Verifique el contrato del endpoint /api/unidades.';
      }
    });
  }

  recargar(): void {
    this.cargarUnidades();
  }

  private resetForm(): void {
    this.formularioUnidad = {
      sigla: '',
      nombre: ''
    };

    this.errorGuardado = '';
    this.modoEdicion = false;
    this.unidadEditandoId = null;
  }

  private cargarUnidades(): void {
    this.cargando = true;
    this.errorCarga = '';

    this.unidadesService.getUnidades().subscribe({
      next: (unidades) => {
        this.unidades = unidades.map((unidad) => this.mapUnidad(unidad));
        this.cargando = false;
      },
      error: () => {
        this.unidades = [];
        this.cargando = false;
        this.errorCarga = 'No se pudo cargar la informacion de unidades desde el backend.';
      }
    });
  }

  private mapUnidad(unidad: ApiUnidad): Unidad {
    return {
      id: Number(unidad.id),
      sigla: String(unidad.sigla ?? ''),
      nombre: String(unidad.nombre ?? '')
    };
  }
}
