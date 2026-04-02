import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import {
  ApiArea,
  ApiSubarea,
  AreasSubareasService
} from '../../../services/areas-subareas.service';

type TipoModal = 'area' | 'subarea';

interface Subarea {
  id: number;
  nombre: string;
  descripcion: string;
}

interface Area {
  id: number;
  nombre: string;
  descripcion: string;
  subareas: Subarea[];
}

@Component({
  selector: 'app-areas-subareas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './areas-subareas.component.html',
  styleUrl: './areas-subareas.component.css'
})
export class AreasSubareasComponent implements OnInit {
  areas: Area[] = [];
  areaSeleccionada: Area | null = null;
  modalActivo = false;
  tipoModal: TipoModal = 'area';
  modoEdicion = false;
  cargando = false;
  cargandoSubareas = false;
  guardando = false;
  errorCarga = '';
  errorGuardado = '';

  private areaEditandoId: number | null = null;
  private subareaEditandoId: number | null = null;

  formularioArea = {
    nombre: '',
    descripcion: ''
  };

  formularioSubarea = {
    nombre: '',
    descripcion: ''
  };

  constructor(private areasSubareasService: AreasSubareasService) {}

  ngOnInit(): void {
    this.cargarAreas();
  }

  get subareasFiltradas(): Subarea[] {
    return this.areaSeleccionada?.subareas ?? [];
  }

  get tituloModal(): string {
    if (this.tipoModal === 'area') {
      return this.modoEdicion ? 'Editar area' : 'Crear nueva area';
    }

    return this.modoEdicion ? 'Editar subarea' : 'Crear nueva subarea';
  }

  get descripcionModal(): string {
    if (this.tipoModal === 'area') {
      return this.modoEdicion
        ? 'Actualice el nombre del area seleccionada.'
        : 'Cree una nueva area para organizar el catalogo operativo.';
    }

    return this.modoEdicion
      ? 'Actualice el nombre de la subarea seleccionada.'
      : 'Registre una subarea asociada al area activa.';
  }

  get nombreAreaActiva(): string {
    return this.areaSeleccionada?.nombre || 'Seleccione un area';
  }

  seleccionarArea(area: Area): void {
    this.areaSeleccionada = area;
    this.cargarSubareasPorArea(area.id);
  }

  abrirModalArea(area?: Area): void {
    this.tipoModal = 'area';
    this.modalActivo = true;
    this.modoEdicion = !!area;
    this.errorGuardado = '';
    this.areaEditandoId = area?.id ?? null;
    this.subareaEditandoId = null;

    this.formularioArea = {
      nombre: area?.nombre ?? '',
      descripcion: area?.descripcion ?? ''
    };
  }

  abrirModalSubarea(subarea?: Subarea): void {
    if (!this.areaSeleccionada) {
      return;
    }

    this.tipoModal = 'subarea';
    this.modalActivo = true;
    this.modoEdicion = !!subarea;
    this.errorGuardado = '';
    this.subareaEditandoId = subarea?.id ?? null;
    this.areaEditandoId = this.areaSeleccionada.id;

    this.formularioSubarea = {
      nombre: subarea?.nombre ?? '',
      descripcion: subarea?.descripcion ?? ''
    };
  }

  editarArea(area: Area): void {
    this.abrirModalArea(area);
  }

  editarSubarea(subarea: Subarea): void {
    this.abrirModalSubarea(subarea);
  }

  guardar(): void {
    if (this.guardando) {
      return;
    }

    if (this.tipoModal === 'area') {
      this.guardarArea();
      return;
    }

    this.guardarSubarea();
  }

  cerrarModal(): void {
    this.modalActivo = false;
    this.resetForm();
  }

  resetForm(): void {
    this.formularioArea = {
      nombre: '',
      descripcion: ''
    };

    this.formularioSubarea = {
      nombre: '',
      descripcion: ''
    };

    this.errorGuardado = '';
    this.modoEdicion = false;
    this.areaEditandoId = null;
    this.subareaEditandoId = null;
  }

  recargar(): void {
    this.cargarAreas();
  }

  private cargarAreas(): void {
    this.cargando = true;
    this.errorCarga = '';

    const selectedId = this.areaSeleccionada?.id ?? null;

    forkJoin({
      areas: this.areasSubareasService.getAreas(),
      subareas: this.areasSubareasService.getSubareas()
    }).subscribe({
      next: ({ areas, subareas }) => {
        this.areas = this.mapAreas(areas, subareas);
        this.areaSeleccionada =
          this.areas.find((area) => area.id === selectedId) ??
          this.areas[0] ??
          null;

        this.cargando = false;

        if (this.areaSeleccionada) {
          this.cargarSubareasPorArea(this.areaSeleccionada.id);
        }
      },
      error: () => {
        this.areas = [];
        this.areaSeleccionada = null;
        this.cargando = false;
        this.errorCarga = 'No se pudo cargar la informacion de areas y subareas desde el backend.';
      }
    });
  }

  private cargarSubareasPorArea(areaId: number): void {
    this.cargandoSubareas = true;

    this.areasSubareasService.getSubareasPorArea(areaId).subscribe({
      next: (subareas) => {
        this.areas = this.areas.map((area) =>
          area.id === areaId
            ? {
                ...area,
                subareas: subareas.map((subarea) => this.mapSubarea(subarea))
              }
            : area
        );

        this.areaSeleccionada = this.areas.find((area) => area.id === areaId) ?? null;
        this.cargandoSubareas = false;
      },
      error: () => {
        this.cargandoSubareas = false;
      }
    });
  }

  private guardarArea(): void {
    const nombre = this.formularioArea.nombre.trim();
    const descripcion = this.formularioArea.descripcion.trim();

    if (!nombre) {
      this.errorGuardado = 'El nombre del area es obligatorio.';
      return;
    }

    const formData = new FormData();
    formData.append('nombre', nombre);
    formData.append('descripcion', descripcion);

    this.guardando = true;
    this.errorGuardado = '';

    const request$ = this.modoEdicion && this.areaEditandoId !== null
      ? this.areasSubareasService.actualizarArea(this.areaEditandoId, formData)
      : this.areasSubareasService.crearArea(formData);

    request$.subscribe({
      next: () => {
        this.guardando = false;
        this.cerrarModal();
        this.cargarAreas();
      },
      error: () => {
        this.guardando = false;
        this.errorGuardado = 'No se pudo guardar el area. Verifique el contrato del endpoint /api/areas.';
      }
    });
  }

  private guardarSubarea(): void {
    if (!this.areaSeleccionada) {
      this.errorGuardado = 'Debe seleccionar un area antes de crear o editar una subarea.';
      return;
    }

    const nombre = this.formularioSubarea.nombre.trim();
    const descripcion = this.formularioSubarea.descripcion.trim();

    if (!nombre) {
      this.errorGuardado = 'El nombre de la subarea es obligatorio.';
      return;
    }

    const formData = new FormData();
    formData.append('nombre', nombre);
    formData.append('descripcion', descripcion);
    formData.append('area_id', String(this.areaSeleccionada.id));

    this.guardando = true;
    this.errorGuardado = '';

    const request$ = this.modoEdicion && this.subareaEditandoId !== null
      ? this.areasSubareasService.actualizarSubarea(this.subareaEditandoId, formData)
      : this.areasSubareasService.crearSubarea(formData);

    request$.subscribe({
      next: () => {
        this.guardando = false;
        this.cerrarModal();
        this.cargarAreas();
      },
      error: () => {
        this.guardando = false;
        this.errorGuardado = 'No se pudo guardar la subarea. Verifique el contrato del endpoint /api/subareas.';
      }
    });
  }

  private mapAreas(areas: ApiArea[], subareas: ApiSubarea[]): Area[] {
    return areas.map((area) => ({
      id: Number(area.id),
      nombre: String(area.nombre ?? ''),
      descripcion: String(area.descripcion ?? ''),
      subareas: subareas
        .filter((subarea) => Number(subarea.area_id) === Number(area.id))
        .map((subarea) => this.mapSubarea(subarea))
    }));
  }

  private mapSubarea(subarea: ApiSubarea): Subarea {
    return {
      id: Number(subarea.id),
      nombre: String(subarea.nombre ?? ''),
      descripcion: String(subarea.descripcion ?? '')
    };
  }
}
