import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';

import {
  ActividadProyectoItem,
  ProyectoListadoItem,
  ProyectosService,
  SoporteProyectoRegistro,
  TrlRegistroItem
} from '../../../services/proyectos.service';

interface ProyectoDashboardAvance {
  id: number;
  titulo: string;
  tituloCorto: string;
  unidad: string;
  matricula: string;
  tipoProyecto: string;
  fechaInicio: string | null;
  documentosCargados: number;
  totalDocumentos: number;
  avanceDocumental: number;
  actividadesConDocumento: number;
  totalActividades: number;
  avanceGantt: number;
  trlCumplidos: number;
  totalTrl: number;
  avanceTrl: number;
  avanceGeneral: number;
  estado: 'Critico' | 'En progreso' | 'Avanzado';
}

interface BarraGrafica {
  label: string;
  value: number;
  helper: string;
  clase: string;
}

interface FiltrosDashboard {
  busqueda: string;
  unidad: string;
  tipoProyecto: string;
  estado: string;
}

type TipoGrafica = 'modulo' | 'estado' | 'top' | 'unidad';
type TipoPivote = 'unidad' | 'tipoProyecto' | 'estado';

interface FilaPivote {
  grupo: string;
  proyectos: number;
  avanceGeneral: number;
  avanceDocumental: number;
  avanceGantt: number;
  avanceTrl: number;
  documentos: string;
  actividades: string;
  trl: string;
}

const TOTAL_TRL_ITEMS = 54;

@Component({
  selector: 'app-dashboard-proyectos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './dashboard-proyectos.component.html',
  styleUrls: ['./dashboard-proyectos.component.css']
})
export class DashboardProyectosComponent implements OnInit {
  @ViewChild('dashboardProyectosExportArea') dashboardProyectosExportArea?: ElementRef<HTMLElement>;

  cargando = false;
  exportandoPdf = false;
  error = '';
  mensajeExportacion = '';
  proyectos: ProyectoDashboardAvance[] = [];

  filtros: FiltrosDashboard = {
    busqueda: '',
    unidad: '',
    tipoProyecto: '',
    estado: ''
  };

  graficaSeleccionada: TipoGrafica = 'modulo';
  tablaPivoteSeleccionada: TipoPivote = 'unidad';

  constructor(
    private proyectosService: ProyectosService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarDashboard();
  }

  get proyectosFiltrados(): ProyectoDashboardAvance[] {
    const busqueda = this.normalizarTexto(this.filtros.busqueda);

    return this.proyectos.filter((proyecto) => {
      const texto = this.normalizarTexto(`${proyecto.titulo} ${proyecto.tituloCorto} ${proyecto.matricula} ${proyecto.unidad}`);
      const coincideBusqueda = !busqueda || texto.includes(busqueda);
      const coincideUnidad = !this.filtros.unidad || proyecto.unidad === this.filtros.unidad;
      const coincideTipo = !this.filtros.tipoProyecto || proyecto.tipoProyecto === this.filtros.tipoProyecto;
      const coincideEstado = !this.filtros.estado || proyecto.estado === this.filtros.estado;

      return coincideBusqueda && coincideUnidad && coincideTipo && coincideEstado;
    });
  }

  get unidadesDisponibles(): string[] {
    return this.valoresUnicos(this.proyectos.map((proyecto) => proyecto.unidad));
  }

  get tiposDisponibles(): string[] {
    return this.valoresUnicos(this.proyectos.map((proyecto) => proyecto.tipoProyecto));
  }

  get totalProyectos(): number {
    return this.proyectosFiltrados.length;
  }

  get promedioGeneral(): number {
    return this.promedio(this.proyectosFiltrados.map((proyecto) => proyecto.avanceGeneral));
  }

  get promedioDocumental(): number {
    return this.promedio(this.proyectosFiltrados.map((proyecto) => proyecto.avanceDocumental));
  }

  get promedioGantt(): number {
    return this.promedio(this.proyectosFiltrados.map((proyecto) => proyecto.avanceGantt));
  }

  get promedioTrl(): number {
    return this.promedio(this.proyectosFiltrados.map((proyecto) => proyecto.avanceTrl));
  }

  get barrasResumen(): BarraGrafica[] {
    return [
      {
        label: 'Documentacion',
        value: this.promedioDocumental,
        helper: `${this.totalDocumentosCargados}/${this.totalDocumentos} documentos`,
        clase: 'docs'
      },
      {
        label: 'Gantt',
        value: this.promedioGantt,
        helper: `${this.totalActividadesConDocumento}/${this.totalActividades} actividades`,
        clase: 'gantt'
      },
      {
        label: 'TRL',
        value: this.promedioTrl,
        helper: `${this.totalTrlCumplidos}/${this.totalTrl} checklist`,
        clase: 'trl'
      }
    ];
  }

  get distribucionEstado(): BarraGrafica[] {
    return ['Critico', 'En progreso', 'Avanzado'].map((estado) => {
      const cantidad = this.proyectosFiltrados.filter((proyecto) => proyecto.estado === estado).length;
      return {
        label: estado,
        value: this.calcularPorcentaje(cantidad, this.totalProyectos),
        helper: `${cantidad} proyecto(s)`,
        clase: estado === 'Critico' ? 'critico' : estado === 'Avanzado' ? 'avanzado' : 'progreso'
      };
    });
  }

  get graficaActualTitulo(): string {
    const titulos: Record<TipoGrafica, string> = {
      modulo: 'Avance por modulo',
      estado: 'Distribucion por estado',
      top: 'Top proyectos por avance',
      unidad: 'Avance promedio por unidad'
    };

    return titulos[this.graficaSeleccionada];
  }

  get barrasGraficaSeleccionada(): BarraGrafica[] {
    if (this.graficaSeleccionada === 'estado') {
      return this.distribucionEstado;
    }

    if (this.graficaSeleccionada === 'top') {
      return this.proyectosTop.map((proyecto, index) => ({
        label: `${index + 1}. ${proyecto.tituloCorto || proyecto.titulo}`,
        value: proyecto.avanceGeneral,
        helper: `${proyecto.matricula} · ${proyecto.estado}`,
        clase: proyecto.estado === 'Critico' ? 'critico' : proyecto.estado === 'Avanzado' ? 'avanzado' : 'progreso'
      }));
    }

    if (this.graficaSeleccionada === 'unidad') {
      return this.agruparProyectos(this.proyectosFiltrados, 'unidad').map((grupo) => ({
        label: grupo.grupo,
        value: grupo.avanceGeneral,
        helper: `${grupo.proyectos} proyecto(s)`,
        clase: 'docs'
      }));
    }

    return this.barrasResumen;
  }

  get tituloTablaPivote(): string {
    const titulos: Record<TipoPivote, string> = {
      unidad: 'Tabla pivote por unidad',
      tipoProyecto: 'Tabla pivote por tipo de proyecto',
      estado: 'Tabla pivote por estado'
    };

    return titulos[this.tablaPivoteSeleccionada];
  }

  get tablaPivote(): FilaPivote[] {
    return this.agruparProyectos(this.proyectosFiltrados, this.tablaPivoteSeleccionada);
  }

  get proyectosTop(): ProyectoDashboardAvance[] {
    return [...this.proyectosFiltrados]
      .sort((a, b) => b.avanceGeneral - a.avanceGeneral || a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base' }))
      .slice(0, 6);
  }

  get totalDocumentosCargados(): number {
    return this.proyectosFiltrados.reduce((acc, proyecto) => acc + proyecto.documentosCargados, 0);
  }

  get totalDocumentos(): number {
    return this.proyectosFiltrados.reduce((acc, proyecto) => acc + proyecto.totalDocumentos, 0);
  }

  get totalActividadesConDocumento(): number {
    return this.proyectosFiltrados.reduce((acc, proyecto) => acc + proyecto.actividadesConDocumento, 0);
  }

  get totalActividades(): number {
    return this.proyectosFiltrados.reduce((acc, proyecto) => acc + proyecto.totalActividades, 0);
  }

  get totalTrlCumplidos(): number {
    return this.proyectosFiltrados.reduce((acc, proyecto) => acc + proyecto.trlCumplidos, 0);
  }

  get totalTrl(): number {
    return this.proyectosFiltrados.reduce((acc, proyecto) => acc + proyecto.totalTrl, 0);
  }

  cargarDashboard(): void {
    this.cargando = true;
    this.error = '';
    this.mensajeExportacion = '';

    this.proyectosService.listarProyectos().pipe(
      switchMap((proyectos) => {
        if (!proyectos.length) {
          return of([] as ProyectoDashboardAvance[]);
        }

        return forkJoin(proyectos.map((proyecto) => this.cargarResumenProyecto(proyecto)));
      })
    ).subscribe({
      next: (proyectos) => {
        this.proyectos = [...proyectos].sort((a, b) => b.avanceGeneral - a.avanceGeneral);
        this.cargando = false;
      },
      error: () => {
        this.error = 'No se pudo cargar el dashboard de proyectos.';
        this.cargando = false;
      }
    });
  }

  limpiarFiltros(): void {
    this.filtros = {
      busqueda: '',
      unidad: '',
      tipoProyecto: '',
      estado: ''
    };
  }

  async descargarInforme(): Promise<void> {
    this.error = '';
    this.mensajeExportacion = '';

    if (this.cargando) {
      this.error = 'Espera a que termine de cargar el dashboard antes de exportar.';
      return;
    }

    if (!this.dashboardProyectosExportArea?.nativeElement || !this.proyectosFiltrados.length) {
      this.error = 'No se encontro contenido suficiente para generar el PDF.';
      return;
    }

    this.exportandoPdf = true;

    try {
      await this.esperarRenderExportacion();

      const { default: html2canvas } = await import('html2canvas');
      const { jsPDF } = await import('jspdf');

      const elemento = this.dashboardProyectosExportArea.nativeElement;
      const canvas = await html2canvas(elemento, {
        backgroundColor: '#f8fbfd',
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: Math.max(elemento.scrollWidth, elemento.clientWidth),
        windowHeight: Math.max(elemento.scrollHeight, elemento.clientHeight),
        scrollX: 0,
        scrollY: -window.scrollY
      });

      const contenido = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const anchoPagina = pdf.internal.pageSize.getWidth();
      const altoPagina = pdf.internal.pageSize.getHeight();
      const margen = 8;
      const anchoUtil = anchoPagina - (margen * 2);
      const altoUtil = altoPagina - (margen * 2);
      const altoImagen = (canvas.height * anchoUtil) / canvas.width;
      let altoRestante = altoImagen;
      let posicionY = margen;

      pdf.addImage(contenido, 'JPEG', margen, posicionY, anchoUtil, altoImagen);
      altoRestante -= altoUtil;

      while (altoRestante > 0) {
        posicionY = margen - (altoImagen - altoRestante);
        pdf.addPage();
        pdf.addImage(contenido, 'JPEG', margen, posicionY, anchoUtil, altoImagen);
        altoRestante -= altoUtil;
      }

      pdf.save(`dashboard-proyectos-${this.formatearFechaArchivo(new Date())}.pdf`);
      this.mensajeExportacion = 'Informe PDF generado correctamente.';
    } catch {
      this.error = 'No se pudo generar el informe PDF del dashboard.';
    } finally {
      this.exportandoPdf = false;
    }
  }

  irAProyecto(proyectoId: number): void {
    this.router.navigate(['/proyectos', proyectoId, 'documentacion-soporte']);
  }

  irAGantt(proyectoId: number, event?: Event): void {
    event?.stopPropagation();
    this.router.navigate(['/proyectos', proyectoId, 'diagrama-gantt']);
  }

  irATrl(proyectoId: number, event?: Event): void {
    event?.stopPropagation();
    this.router.navigate(['/proyectos', proyectoId, 'trl']);
  }

  irAListado(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  trackByProyecto(_: number, proyecto: ProyectoDashboardAvance): number {
    return proyecto.id;
  }

  trackByBarra(_: number, barra: BarraGrafica): string {
    return barra.label;
  }

  private cargarResumenProyecto(proyecto: ProyectoListadoItem) {
    return forkJoin({
      documentos: this.proyectosService.obtenerDocumentacionSoporte(proyecto.id).pipe(catchError(() => of([] as SoporteProyectoRegistro[]))),
      actividades: this.proyectosService.listarActividadesProyecto(proyecto.id).pipe(catchError(() => of([] as ActividadProyectoItem[]))),
      trl: this.proyectosService.listarTablaTrl(proyecto.id).pipe(catchError(() => of([] as TrlRegistroItem[])))
    }).pipe(
      map(({ documentos, actividades, trl }) => this.construirResumenProyecto(proyecto, documentos, actividades, trl))
    );
  }

  private construirResumenProyecto(
    proyecto: ProyectoListadoItem,
    documentos: SoporteProyectoRegistro[],
    actividades: ActividadProyectoItem[],
    trl: TrlRegistroItem[]
  ): ProyectoDashboardAvance {
    const totalDocumentos = documentos.length;
    const documentosCargados = documentos.filter((documento) => this.documentoTieneArchivo(documento)).length;
    const actividadesConDocumento = actividades.filter((actividad) => this.actividadTieneDocumento(actividad)).length;
    const trlCumplidos = trl.filter((item) => !!item.cumple_trl).length;

    const avanceDocumental = this.calcularPorcentaje(documentosCargados, totalDocumentos);
    const avanceGantt = this.calcularPorcentaje(actividadesConDocumento, actividades.length);
    const avanceTrl = this.calcularPorcentaje(trlCumplidos, TOTAL_TRL_ITEMS);
    const avanceGeneral = this.promedio([avanceDocumental, avanceGantt, avanceTrl]);

    return {
      id: proyecto.id,
      titulo: proyecto.titulo,
      tituloCorto: proyecto.titulo_corto,
      unidad: proyecto.unidad || 'Sin unidad',
      matricula: proyecto.numero_matricula || 'Sin matricula',
      tipoProyecto: proyecto.tipo_proyecto || 'Sin tipo',
      fechaInicio: proyecto.fecha_inicio,
      documentosCargados,
      totalDocumentos,
      avanceDocumental,
      actividadesConDocumento,
      totalActividades: actividades.length,
      avanceGantt,
      trlCumplidos,
      totalTrl: TOTAL_TRL_ITEMS,
      avanceTrl,
      avanceGeneral,
      estado: this.obtenerEstadoAvance(avanceGeneral)
    };
  }

  private documentoTieneArchivo(documento: SoporteProyectoRegistro): boolean {
    return !!documento.documento || (Array.isArray(documento.archivos) && documento.archivos.length > 0);
  }

  private actividadTieneDocumento(actividad: ActividadProyectoItem): boolean {
    return !!String(actividad.documento_entrega || actividad.url_documento_entrega || '').trim();
  }

  private obtenerEstadoAvance(avance: number): ProyectoDashboardAvance['estado'] {
    if (avance >= 80) {
      return 'Avanzado';
    }

    if (avance >= 40) {
      return 'En progreso';
    }

    return 'Critico';
  }

  private calcularPorcentaje(parte: number, total: number): number {
    if (!total) {
      return 0;
    }

    return Math.round((parte / total) * 100);
  }

  private promedio(valores: number[]): number {
    const validos = valores.filter((valor) => Number.isFinite(valor));
    if (!validos.length) {
      return 0;
    }

    return Math.round(validos.reduce((acc, valor) => acc + valor, 0) / validos.length);
  }

  private valoresUnicos(valores: string[]): string[] {
    return Array.from(new Set(valores.filter((valor) => !!String(valor || '').trim())))
      .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }

  private agruparProyectos(proyectos: ProyectoDashboardAvance[], campo: TipoPivote): FilaPivote[] {
    const grupos = new Map<string, ProyectoDashboardAvance[]>();

    proyectos.forEach((proyecto) => {
      const clave = String(proyecto[campo] || 'Sin dato');
      const actuales = grupos.get(clave) || [];
      actuales.push(proyecto);
      grupos.set(clave, actuales);
    });

    return Array.from(grupos.entries())
      .map(([grupo, items]) => {
        const documentosCargados = items.reduce((acc, proyecto) => acc + proyecto.documentosCargados, 0);
        const totalDocumentos = items.reduce((acc, proyecto) => acc + proyecto.totalDocumentos, 0);
        const actividadesConDocumento = items.reduce((acc, proyecto) => acc + proyecto.actividadesConDocumento, 0);
        const totalActividades = items.reduce((acc, proyecto) => acc + proyecto.totalActividades, 0);
        const trlCumplidos = items.reduce((acc, proyecto) => acc + proyecto.trlCumplidos, 0);
        const totalTrl = items.reduce((acc, proyecto) => acc + proyecto.totalTrl, 0);

        return {
          grupo,
          proyectos: items.length,
          avanceGeneral: this.promedio(items.map((proyecto) => proyecto.avanceGeneral)),
          avanceDocumental: this.promedio(items.map((proyecto) => proyecto.avanceDocumental)),
          avanceGantt: this.promedio(items.map((proyecto) => proyecto.avanceGantt)),
          avanceTrl: this.promedio(items.map((proyecto) => proyecto.avanceTrl)),
          documentos: `${documentosCargados}/${totalDocumentos}`,
          actividades: `${actividadesConDocumento}/${totalActividades}`,
          trl: `${trlCumplidos}/${totalTrl}`
        };
      })
      .sort((a, b) => b.avanceGeneral - a.avanceGeneral || a.grupo.localeCompare(b.grupo, 'es', { sensitivity: 'base' }));
  }

  private normalizarTexto(valor: string): string {
    return String(valor || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private async esperarRenderExportacion(): Promise<void> {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    if ('fonts' in document) {
      await (document as Document & { fonts?: { ready: Promise<void> } }).fonts?.ready;
    }
  }

  private formatearFechaArchivo(fecha: Date): string {
    const yyyy = fecha.getFullYear();
    const mm = `${fecha.getMonth() + 1}`.padStart(2, '0');
    const dd = `${fecha.getDate()}`.padStart(2, '0');
    const hh = `${fecha.getHours()}`.padStart(2, '0');
    const mi = `${fecha.getMinutes()}`.padStart(2, '0');
    return `${yyyy}${mm}${dd}-${hh}${mi}`;
  }
}
