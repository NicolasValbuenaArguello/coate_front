import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { ApiArea, ApiSubarea, AreasSubareasService } from '../../../services/areas-subareas.service';
import {
  ListarProyectosParams,
  ProyectoListadoItem,
  ProyectosService
} from '../../../services/proyectos.service';

@Component({
  selector: 'app-listado-proyectos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './listado-proyectos.component.html',
  styleUrls: ['./listado-proyectos.component.css']
})
export class ListadoProyectosComponent implements OnInit {
  proyectos: ProyectoListadoItem[] = [];
  areas: ApiArea[] = [];
  subareas: ApiSubarea[] = [];
  subareasFiltradas: ApiSubarea[] = [];
  menuAbiertoProyectoId: number | null = null;

  cargando = false;
  error = '';

  filtros: ListarProyectosParams = {
    numero_matricula: '',
    titulo: '',
    id_area: null,
    id_subarea: null,
    fecha_inicio_desde: '',
    fecha_inicio_hasta: ''
  };

  constructor(
    private proyectosService: ProyectosService,
    private areasSubareasService: AreasSubareasService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargarProyectos();
  }

  irAHome(): void {
    this.router.navigate(['/home']);
  }

  cargarCatalogos(): void {
    this.areasSubareasService.getAreas().subscribe({
      next: (areas) => {
        this.areas = areas;
      }
    });

    this.areasSubareasService.getSubareas().subscribe({
      next: (subareas) => {
        this.subareas = subareas;
        this.aplicarFiltroSubareas();
      }
    });
  }

  onAreaChange(): void {
    this.filtros.id_subarea = null;
    this.aplicarFiltroSubareas();
  }

  buscar(): void {
    this.cargarProyectos();
  }

  limpiarFiltros(): void {
    this.filtros = {
      numero_matricula: '',
      titulo: '',
      id_area: null,
      id_subarea: null,
      fecha_inicio_desde: '',
      fecha_inicio_hasta: ''
    };

    this.aplicarFiltroSubareas();
    this.cargarProyectos();
  }

  trackByProyecto(_: number, proyecto: ProyectoListadoItem): number {
    return proyecto.id;
  }

  toggleMenuContextual(event: MouseEvent, proyectoId: number): void {
    event.stopPropagation();
    this.menuAbiertoProyectoId = this.menuAbiertoProyectoId === proyectoId ? null : proyectoId;
  }

  editarProyecto(event: MouseEvent, proyectoId: number): void {
    event.stopPropagation();
    this.menuAbiertoProyectoId = null;
    this.router.navigate(['/proyectos/editar', proyectoId]);
  }

  subirDocumentacionSoporte(event: MouseEvent, proyectoId: number): void {
    event.stopPropagation();
    this.menuAbiertoProyectoId = null;
    this.router.navigate(['/proyectos', proyectoId, 'documentacion-soporte']);
  }

  abrirDiagramaGantt(event: MouseEvent, proyectoId: number): void {
    event.stopPropagation();
    this.menuAbiertoProyectoId = null;
    this.router.navigate(['/proyectos', proyectoId, 'diagrama-gantt']);
  }

  abrirModuloTrl(event: MouseEvent, proyectoId: number): void {
    event.stopPropagation();
    this.menuAbiertoProyectoId = null;
    this.router.navigate(['/proyectos', proyectoId, 'trl']);
  }

  @HostListener('document:click')
  cerrarMenusPorClickFuera(): void {
    this.menuAbiertoProyectoId = null;
  }

  formatearFecha(valor?: string | null): string {
    if (!valor) {
      return 'Sin fecha';
    }

    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) {
      return valor;
    }

    return fecha.toLocaleDateString('es-CO');
  }

  private cargarProyectos(): void {
    this.cargando = true;
    this.error = '';
    this.menuAbiertoProyectoId = null;

    this.proyectosService.listarProyectos(this.filtros).subscribe({
      next: (proyectos) => {
        this.proyectos = proyectos;
        this.cargando = false;
      },
      error: (error: HttpErrorResponse) => {
        this.cargando = false;
        this.error = this.obtenerMensajeError(error, 'No se pudo cargar el listado de proyectos.');
      }
    });
  }

  private aplicarFiltroSubareas(): void {
    const areaId = Number(this.filtros.id_area);

    if (!areaId) {
      this.subareasFiltradas = [];
      return;
    }

    this.subareasFiltradas = this.subareas.filter((subarea) => Number(subarea.area_id) === areaId);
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
