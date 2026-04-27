import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';

import {
  ActividadProyectoItem,
  ProyectoListadoItem,
  ProyectosService,
  SoporteProyectoRegistro,
  TrlRegistroItem
} from '../../services/proyectos.service';

interface ProyectoDashboardItem {
  id: number;
  titulo: string;
  tituloCorto: string;
  unidad: string;
  numeroMatricula: string;
  tipoProyecto: string | null;
  fechaInicio: string | null;
  documentosCargados: number;
  totalDocumentos: number;
  avanceDocumentos: number;
  actividadesConDocumento: number;
  totalActividades: number;
  avanceGantt: number;
  trlCumplidos: number;
  totalTrl: number;
  avanceTrl: number;
  avanceGeneral: number;
}

interface DashboardMetricCard {
  label: string;
  value: string;
  helper: string;
}

const TOTAL_TRL_ITEMS = 54;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  @ViewChild('dashboardExportArea') dashboardExportArea?: ElementRef<HTMLElement>;

  cargando = false;
  exportandoPdf = false;
  error = '';
  mensajeExportacion = '';
  proyectos: ProyectoDashboardItem[] = [];

  constructor(
    private proyectosService: ProyectosService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarDashboard();
  }

  get metricasGlobales(): DashboardMetricCard[] {
    return [
      {
        label: 'Proyectos activos',
        value: String(this.totalProyectos),
        helper: this.totalProyectos === 1 ? '1 proyecto visible' : `${this.totalProyectos} proyectos visibles`
      },
      {
        label: 'Avance documental',
        value: `${this.promedioDocumentos}%`,
        helper: `${this.documentosCargadosGlobales} documentos cargados de ${this.documentosTotalesGlobales}`
      },
      {
        label: 'Avance Gantt',
        value: `${this.promedioGantt}%`,
        helper: `${this.actividadesConDocumentoGlobales} actividades con documento de ${this.actividadesTotalesGlobales}`
      },
      {
        label: 'Avance TRL',
        value: `${this.promedioTrl}%`,
        helper: `${this.trlCumplidosGlobales} checklist TRL cumplidos de ${this.trlTotalesGlobales}`
      }
    ];
  }

  get totalProyectos(): number {
    return this.proyectos.length;
  }

  get documentosCargadosGlobales(): number {
    return this.proyectos.reduce((acc, proyecto) => acc + proyecto.documentosCargados, 0);
  }

  get documentosTotalesGlobales(): number {
    return this.proyectos.reduce((acc, proyecto) => acc + proyecto.totalDocumentos, 0);
  }

  get actividadesConDocumentoGlobales(): number {
    return this.proyectos.reduce((acc, proyecto) => acc + proyecto.actividadesConDocumento, 0);
  }

  get actividadesTotalesGlobales(): number {
    return this.proyectos.reduce((acc, proyecto) => acc + proyecto.totalActividades, 0);
  }

  get trlCumplidosGlobales(): number {
    return this.proyectos.reduce((acc, proyecto) => acc + proyecto.trlCumplidos, 0);
  }

  get trlTotalesGlobales(): number {
    return this.proyectos.reduce((acc, proyecto) => acc + proyecto.totalTrl, 0);
  }

  get promedioDocumentos(): number {
    return this.promedio(this.proyectos.map((proyecto) => proyecto.avanceDocumentos));
  }

  get promedioGantt(): number {
    return this.promedio(this.proyectos.map((proyecto) => proyecto.avanceGantt));
  }

  get promedioTrl(): number {
    return this.promedio(this.proyectos.map((proyecto) => proyecto.avanceTrl));
  }

  trackByProyecto(_: number, proyecto: ProyectoDashboardItem): number {
    return proyecto.id;
  }

  cargarDashboard(): void {
    this.cargando = true;
    this.error = '';
    this.mensajeExportacion = '';

    this.proyectosService.listarProyectos().pipe(
      switchMap((proyectos) => {
        if (!proyectos.length) {
          return of([] as ProyectoDashboardItem[]);
        }

        return forkJoin(proyectos.map((proyecto) => this.cargarResumenProyecto(proyecto)));
      })
    ).subscribe({
      next: (proyectos) => {
        this.proyectos = [...proyectos].sort((a, b) => b.avanceGeneral - a.avanceGeneral || a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base' }));
        this.cargando = false;
      },
      error: () => {
        this.error = 'No se pudo cargar el dashboard de proyectos.';
        this.cargando = false;
      }
    });
  }

  irADocumentacion(proyectoId: number): void {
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

  irAListadoProyectos(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  async exportarDashboardPdf(): Promise<void> {
    this.error = '';
    this.mensajeExportacion = '';

    if (this.cargando) {
      this.error = 'Espera a que termine de cargar el dashboard antes de exportar.';
      return;
    }

    if (!this.dashboardExportArea?.nativeElement) {
      this.error = 'No se encontro el contenedor del dashboard para exportar.';
      return;
    }

    this.exportandoPdf = true;

    try {
      await this.esperarRenderExportacion();

      const { default: html2canvas } = await import('html2canvas');
      const { jsPDF } = await import('jspdf');

      const elemento = this.dashboardExportArea.nativeElement;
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

      const marcaTiempo = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      pdf.save(`dashboard-proyectos-${marcaTiempo}.pdf`);
      this.mensajeExportacion = 'Informe PDF generado correctamente.';
    } catch {
      this.error = 'No se pudo generar el informe PDF del dashboard.';
    } finally {
      this.exportandoPdf = false;
    }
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
  ): ProyectoDashboardItem {
    const totalDocumentos = documentos.length;
    const documentosCargados = documentos.filter((documento) => this.documentoTieneArchivo(documento)).length;
    const actividadesConDocumento = actividades.filter((actividad) => this.actividadTieneDocumento(actividad)).length;
    const trlCumplidos = trl.filter((item) => !!item.cumple_trl).length;

    const avanceDocumentos = this.calcularPorcentaje(documentosCargados, totalDocumentos);
    const avanceGantt = this.calcularPorcentaje(actividadesConDocumento, actividades.length);
    const avanceTrl = this.calcularPorcentaje(trlCumplidos, TOTAL_TRL_ITEMS);
    const avanceGeneral = this.promedio([avanceDocumentos, avanceGantt, avanceTrl]);

    return {
      id: proyecto.id,
      titulo: proyecto.titulo,
      tituloCorto: proyecto.titulo_corto,
      unidad: proyecto.unidad,
      numeroMatricula: proyecto.numero_matricula,
      tipoProyecto: proyecto.tipo_proyecto,
      fechaInicio: proyecto.fecha_inicio,
      documentosCargados,
      totalDocumentos,
      avanceDocumentos,
      actividadesConDocumento,
      totalActividades: actividades.length,
      avanceGantt,
      trlCumplidos,
      totalTrl: TOTAL_TRL_ITEMS,
      avanceTrl,
      avanceGeneral
    };
  }

  private documentoTieneArchivo(documento: SoporteProyectoRegistro): boolean {
    return !!documento.documento || (Array.isArray(documento.archivos) && documento.archivos.length > 0);
  }

  private actividadTieneDocumento(actividad: ActividadProyectoItem): boolean {
    return !!String(actividad.documento_entrega || '').trim();
  }

  private calcularPorcentaje(parte: number, total: number): number {
    if (!total) {
      return 0;
    }

    return Math.round((parte / total) * 100);
  }

  private promedio(valores: number[]): number {
    if (!valores.length) {
      return 0;
    }

    return Math.round(valores.reduce((acc, valor) => acc + valor, 0) / valores.length);
  }

  private async esperarRenderExportacion(): Promise<void> {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    if ('fonts' in document) {
      await (document as Document & { fonts?: { ready: Promise<void> } }).fonts?.ready;
    }
  }

}
