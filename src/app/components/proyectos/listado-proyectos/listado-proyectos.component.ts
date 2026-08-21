import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, OnInit, ViewChild } from '@angular/core';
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
  menuAbiertoHaciaArriba = false;
  menuPosicion = { top: 0, left: 0 };

  @ViewChild('menuContextual') private menuContextual?: ElementRef<HTMLElement>;

  private botonMenuActivo?: HTMLElement;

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
    if (this.menuAbiertoProyectoId === proyectoId) {
      this.cerrarMenuContextual();
      return;
    }

    this.menuAbiertoProyectoId = proyectoId;
    this.botonMenuActivo = event.currentTarget as HTMLElement;
    this.menuAbiertoHaciaArriba = false;
    this.posicionarMenuContextual();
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
    this.cerrarMenuContextual();
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  reposicionarMenuContextual(): void {
    if (this.menuAbiertoProyectoId !== null) {
      this.posicionarMenuContextual();
    }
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
    this.cerrarMenuContextual();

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

  private cerrarMenuContextual(): void {
    this.menuAbiertoProyectoId = null;
    this.botonMenuActivo = undefined;
    this.menuAbiertoHaciaArriba = false;
  }

  private posicionarMenuContextual(): void {
    if (!this.botonMenuActivo) {
      return;
    }

    requestAnimationFrame(() => {
      const boton = this.botonMenuActivo;
      const menu = this.menuContextual?.nativeElement;

      if (!boton || !menu || this.menuAbiertoProyectoId === null) {
        return;
      }

      const botonRect = boton.getBoundingClientRect();
      const menuWidth = menu.offsetWidth;
      const menuHeight = menu.offsetHeight;
      const margen = 8;
      const espacioInferior = window.innerHeight - botonRect.bottom - margen;
      const espacioSuperior = botonRect.top - margen;
      const abrirArriba = espacioInferior < menuHeight && espacioSuperior >= menuHeight;
      const top = abrirArriba
        ? botonRect.top - menuHeight - margen
        : Math.min(botonRect.bottom + margen, window.innerHeight - menuHeight - margen);
      const left = Math.min(
        Math.max(margen, botonRect.right - menuWidth),
        window.innerWidth - menuWidth - margen
      );

      this.menuAbiertoHaciaArriba = abrirArriba;
      this.menuPosicion = {
        top: Math.max(margen, top),
        left: Math.max(margen, left)
      };
    });
  }
}
