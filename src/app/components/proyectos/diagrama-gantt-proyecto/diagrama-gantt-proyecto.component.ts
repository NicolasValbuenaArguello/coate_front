import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin, Observable, of } from 'rxjs';

import { environment } from '../../../../environments/environment';
import {
  ActividadProyectoItem,
  CrearActividadProyectoPayload,
  ProyectosService
} from '../../../services/proyectos.service';

interface ActividadBarra {
  item: ActividadProyectoItem;
  inicioLabel: string;
  finLabel: string;
  leftPct: number;
  widthPct: number;
  estadoClase: string;
}

interface MesMarca {
  label: string;
  leftPct: number;
  mostrarLabel: boolean;
}

interface SemanaMarca {
  leftPct: number;
}

interface ActividadLocal extends ActividadProyectoItem {
  isNew: boolean;
  isDirty: boolean;
  archivoEntregaLocal: File | null;
}

type EscalaGantt = 'semana' | 'mes' | 'bimestre' | 'trimestre' | 'semestre';

@Component({
  selector: 'app-diagrama-gantt-proyecto',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './diagrama-gantt-proyecto.component.html',
  styleUrls: ['./diagrama-gantt-proyecto.component.css']
})
export class DiagramaGanttProyectoComponent implements OnInit, OnDestroy {
  @ViewChild('ganttExportArea') ganttExportArea?: ElementRef<HTMLElement>;
  @ViewChild('actividadModal') actividadModal?: ElementRef<HTMLElement>;
  @ViewChild('visorDocumentoModal') visorDocumentoModal?: ElementRef<HTMLElement>;

  proyectoId: number | null = null;
  tituloProyecto = '';

  cargando = false;
  guardando = false;
  error = '';
  exito = '';
  modalAbierto = false;
  visorDocumentoAbierto = false;
  editandoIndice: number | null = null;
  arrastrandoModal = false;
  arrastrandoVisorDocumento = false;
  modalPosicion: { x: number; y: number } | null = null;
  private modalOffset = { x: 0, y: 0 };
  visorDocumentoPosicion: { x: number; y: number } | null = null;
  private visorDocumentoOffset = { x: 0, y: 0 };
  private visorDocumentoUrlTemporal: string | null = null;
  private actividadVistaPrevia: ActividadLocal | null = null;
  documentoVistaPreviaSegura: SafeResourceUrl | null = null;

  documentoVistaPrevia: {
    nombre: string;
    url: string;
    extension: string;
  } | null = null;

  actividades: ActividadLocal[] = [];

  form = {
    actividad: '',
    descripcion: '',
    fecha_inicio: '',
    fecha_fin: '',
    estado: 'Pendiente',
    estado_documento_entrega: 'Pendiente'
  };

  archivoEntrega: File | null = null;

  readonly estadosActividad = ['Pendiente', 'En progreso', 'Completada', 'Bloqueada'];
  readonly estadosDocumento = ['Pendiente', 'Cargado', 'Aprobado', 'Rechazado'];
  readonly opcionesEscala: Array<{ label: string; value: EscalaGantt }> = [
    { label: 'Semana', value: 'semana' },
    { label: 'Mes', value: 'mes' },
    { label: 'Bimestre', value: 'bimestre' },
    { label: 'Trimestre', value: 'trimestre' },
    { label: 'Semestre', value: 'semestre' }
  ];

  escalaSeleccionada: EscalaGantt = 'mes';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer,
    private proyectosService: ProyectosService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id || Number.isNaN(id)) {
      this.error = 'No se pudo identificar el proyecto.';
      return;
    }

    this.proyectoId = id;
    this.cargarProyecto();
    this.cargarActividades();
  }

  ngOnDestroy(): void {
    this.liberarVisorDocumento();
  }

  irAHome(): void {
    this.router.navigate(['/home']);
  }

  volverAlListado(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  tieneCambiosPendientesSinGuardar(): boolean {
    return this.actividades.some((actividad) => actividad.isDirty || !!actividad.archivoEntregaLocal);
  }

  confirmarSalidaConCambiosPendientes(): boolean {
    if (!this.tieneCambiosPendientesSinGuardar()) {
      return true;
    }

    return window.confirm(
      'Tienes cambios pendientes por guardar. Si sales del modulo, perderas los archivos o cambios no guardados. ¿Deseas salir?'
    );
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): string | void {
    if (!this.tieneCambiosPendientesSinGuardar()) {
      return;
    }

    event.preventDefault();
    event.returnValue = '';
    return '';
  }

  actividadTieneDocumentoDisponible(actividad: ActividadLocal): boolean {
    return !!actividad.archivoEntregaLocal || !!String(actividad.documento_entrega || '').trim();
  }

  verDocumentoActividad(actividad: ActividadLocal): void {
    const url = this.obtenerUrlDocumentoActividad(actividad);
    if (!url) {
      return;
    }

    this.liberarVisorDocumento();
    this.documentoVistaPrevia = {
      nombre: this.obtenerNombreDocumentoActividad(actividad),
      url,
      extension: this.obtenerExtensionDocumentoActividad(actividad)
    };
    this.documentoVistaPreviaSegura = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    this.actividadVistaPrevia = actividad;
    this.visorDocumentoPosicion = null;
    this.arrastrandoVisorDocumento = false;
    this.visorDocumentoAbierto = true;
    setTimeout(() => this.centrarVisorDocumento(), 0);

    if (actividad.archivoEntregaLocal && url.startsWith('blob:')) {
      this.visorDocumentoUrlTemporal = url;
    }
  }

  descargarDocumentoActividad(actividad: ActividadLocal): void {
    const url = this.obtenerUrlDocumentoActividad(actividad);
    if (!url) {
      return;
    }

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = this.obtenerNombreDocumentoActividad(actividad);
    enlace.target = '_blank';
    enlace.rel = 'noopener';
    enlace.click();

    this.liberarUrlTemporalActividad(actividad, url);
  }

  cerrarVisorDocumento(): void {
    this.visorDocumentoAbierto = false;
    this.arrastrandoVisorDocumento = false;
    this.visorDocumentoPosicion = null;
    this.liberarVisorDocumento();
  }

  descargarDocumentoVistaPrevia(): void {
    if (!this.actividadVistaPrevia) {
      return;
    }

    this.descargarDocumentoActividad(this.actividadVistaPrevia);
  }

  get documentoVistaPreviaEsImagen(): boolean {
    const extension = this.documentoVistaPrevia?.extension || '';
    return ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(extension);
  }

  get documentoVistaPreviaEsPdf(): boolean {
    return (this.documentoVistaPrevia?.extension || '') === 'pdf';
  }

  abrirNuevaActividad(): void {
    this.editandoIndice = null;
    this.modalPosicion = null;
    this.arrastrandoModal = false;
    this.form = {
      actividad: '',
      descripcion: '',
      fecha_inicio: '',
      fecha_fin: '',
      estado: 'Pendiente',
      estado_documento_entrega: 'Pendiente'
    };
    this.archivoEntrega = null;
    this.modalAbierto = true;
    setTimeout(() => this.centrarModal(), 0);
  }

  abrirEditarActividad(indice: number): void {
    const actividad = this.actividades[indice];
    if (!actividad) {
      return;
    }

    this.editandoIndice = indice;
    this.modalPosicion = null;
    this.arrastrandoModal = false;
    this.form = {
      actividad: actividad.actividad || '',
      descripcion: actividad.descripcion || '',
      fecha_inicio: actividad.fecha_inicio ? String(actividad.fecha_inicio).slice(0, 10) : '',
      fecha_fin: actividad.fecha_fin ? String(actividad.fecha_fin).slice(0, 10) : '',
      estado: actividad.estado || 'Pendiente',
      estado_documento_entrega: actividad.estado_documento_entrega || 'Pendiente'
    };
    this.archivoEntrega = null;
    this.modalAbierto = true;
    setTimeout(() => this.centrarModal(), 0);
  }

  cerrarModalActividad(): void {
    this.modalAbierto = false;
    this.editandoIndice = null;
    this.archivoEntrega = null;
    this.arrastrandoModal = false;
    this.modalPosicion = null;
  }

  iniciarArrastreModal(event: MouseEvent): void {
    if (!this.modalAbierto || !this.actividadModal?.nativeElement) {
      return;
    }

    const rect = this.actividadModal.nativeElement.getBoundingClientRect();
    if (!this.modalPosicion) {
      this.modalPosicion = { x: rect.left, y: rect.top };
    }

    this.arrastrandoModal = true;
    this.modalOffset = {
      x: event.clientX - (this.modalPosicion?.x ?? rect.left),
      y: event.clientY - (this.modalPosicion?.y ?? rect.top)
    };
    event.preventDefault();
  }

  iniciarArrastreVisorDocumento(event: MouseEvent): void {
    if (!this.visorDocumentoAbierto || !this.visorDocumentoModal?.nativeElement) {
      return;
    }

    const rect = this.visorDocumentoModal.nativeElement.getBoundingClientRect();
    if (!this.visorDocumentoPosicion) {
      this.visorDocumentoPosicion = { x: rect.left, y: rect.top };
    }

    this.arrastrandoVisorDocumento = true;
    this.visorDocumentoOffset = {
      x: event.clientX - (this.visorDocumentoPosicion?.x ?? rect.left),
      y: event.clientY - (this.visorDocumentoPosicion?.y ?? rect.top)
    };
    event.preventDefault();
  }

  @HostListener('document:mousemove', ['$event'])
  moverModal(event: MouseEvent): void {
    if (this.arrastrandoModal) {
      this.modalPosicion = {
        x: Math.max(8, event.clientX - this.modalOffset.x),
        y: Math.max(8, event.clientY - this.modalOffset.y)
      };
    }

    if (this.arrastrandoVisorDocumento) {
      this.visorDocumentoPosicion = {
        x: Math.max(8, event.clientX - this.visorDocumentoOffset.x),
        y: Math.max(8, event.clientY - this.visorDocumentoOffset.y)
      };
    }
  }

  @HostListener('document:mouseup')
  detenerArrastreModal(): void {
    this.arrastrandoModal = false;
    this.arrastrandoVisorDocumento = false;
  }

  get estiloModal(): Record<string, string> {
    if (!this.modalPosicion) {
      return {};
    }

    return {
      position: 'fixed',
      left: `${this.modalPosicion.x}px`,
      top: `${this.modalPosicion.y}px`,
      margin: '0'
    };
  }

  get estiloVisorDocumento(): Record<string, string> {
    if (!this.visorDocumentoPosicion) {
      return {};
    }

    return {
      position: 'fixed',
      left: `${this.visorDocumentoPosicion.x}px`,
      top: `${this.visorDocumentoPosicion.y}px`,
      margin: '0'
    };
  }

  private centrarModal(): void {
    const modalEl = this.actividadModal?.nativeElement;
    if (!modalEl) {
      return;
    }

    const rect = modalEl.getBoundingClientRect();
    const x = Math.max(8, (window.innerWidth - rect.width) / 2);
    const y = Math.max(8, (window.innerHeight - rect.height) / 2);
    this.modalPosicion = { x, y };
  }

  private centrarVisorDocumento(): void {
    const modalEl = this.visorDocumentoModal?.nativeElement;
    if (!modalEl) {
      return;
    }

    const rect = modalEl.getBoundingClientRect();
    const x = Math.max(8, (window.innerWidth - rect.width) / 2);
    const y = Math.max(8, (window.innerHeight - rect.height) / 2);
    this.visorDocumentoPosicion = { x, y };
  }

  seleccionarArchivo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0] ?? null;
    this.archivoEntrega = file;
    input.value = '';
  }

  limpiarArchivo(): void {
    this.archivoEntrega = null;
  }

  guardarActividadEnBorrador(): void {
    this.error = '';
    this.exito = '';

    if (!this.form.actividad.trim()) {
      this.error = 'El campo actividad es obligatorio.';
      return;
    }

    if (this.form.fecha_inicio && this.form.fecha_fin && this.form.fecha_fin < this.form.fecha_inicio) {
      this.error = 'La fecha fin no puede ser menor a la fecha inicio.';
      return;
    }

    if (this.editandoIndice === null) {
      this.actividades.unshift({
        id: -Date.now(),
        proyecto_id: this.proyectoId || 0,
        actividad: this.form.actividad.trim(),
        descripcion: this.form.descripcion.trim() || null,
        fecha_inicio: this.form.fecha_inicio || null,
        fecha_fin: this.form.fecha_fin || null,
        estado: this.form.estado,
        documento_entrega: this.archivoEntrega ? this.archivoEntrega.name : null,
        estado_documento_entrega: this.form.estado_documento_entrega,
        isNew: true,
        isDirty: true,
        archivoEntregaLocal: this.archivoEntrega
      });
      this.exito = 'Actividad agregada al borrador. Aun no se guarda en backend.';
    } else {
      const actual = this.actividades[this.editandoIndice];
      if (!actual) {
        return;
      }

      actual.actividad = this.form.actividad.trim();
      actual.descripcion = this.form.descripcion.trim() || null;
      actual.fecha_inicio = this.form.fecha_inicio || null;
      actual.fecha_fin = this.form.fecha_fin || null;
      actual.estado = this.form.estado;
      actual.estado_documento_entrega = this.form.estado_documento_entrega;

      if (this.archivoEntrega) {
        actual.archivoEntregaLocal = this.archivoEntrega;
        actual.documento_entrega = this.archivoEntrega.name;
      }

      actual.isDirty = true;
      this.exito = 'Actividad actualizada en borrador. Aun no se guarda en backend.';
    }

    this.cerrarModalActividad();
  }

  guardarCambiosBackend(): void {
    if (!this.proyectoId) {
      return;
    }

    this.error = '';
    this.exito = '';

    const pendientes = this.actividades.filter((item) => item.isDirty);
    if (!pendientes.length) {
      this.exito = 'No hay cambios pendientes por guardar.';
      return;
    }

    const peticiones: Observable<any>[] = pendientes.map((item) => {
      const payload: CrearActividadProyectoPayload = {
        actividad: item.actividad,
        descripcion: item.descripcion || '',
        fecha_inicio: item.fecha_inicio,
        fecha_fin: item.fecha_fin,
        estado: item.estado || 'Pendiente',
        estado_documento_entrega: item.estado_documento_entrega || 'Pendiente',
        documento_entrega: item.archivoEntregaLocal
      };

      if (item.isNew) {
        return this.proyectosService.crearActividadProyecto(this.proyectoId as number, payload);
      }

      if (item.id <= 0) {
        return of(null);
      }

      return this.proyectosService.actualizarActividadProyecto(this.proyectoId as number, item.id, payload);
    });

    this.guardando = true;
    forkJoin(peticiones).subscribe({
      next: () => {
        this.guardando = false;
        this.exito = 'Cambios guardados correctamente en backend.';
        this.cargarActividades();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando = false;
        this.error = this.obtenerMensajeError(error, 'No se pudieron guardar los cambios.');
      }
    });
  }

  async exportarGanttComoImagen(): Promise<void> {
    this.error = '';
    this.exito = '';

    if (!this.ganttExportArea?.nativeElement) {
      this.error = 'No se pudo encontrar el contenedor del Gantt para exportar.';
      return;
    }

    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(this.ganttExportArea.nativeElement, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true
      });

      const enlace = document.createElement('a');
      const marcaTiempo = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      enlace.download = `gantt-proyecto-${this.proyectoId || 'sin-id'}-${marcaTiempo}.png`;
      enlace.href = canvas.toDataURL('image/png');
      enlace.click();

      this.exito = 'Diagrama exportado correctamente en formato PNG.';
    } catch {
      this.error = 'No se pudo exportar el diagrama.';
    }
  }

  get totalPendientes(): number {
    return this.actividades.filter((item) => item.isDirty).length;
  }

  get actividadesGantt(): ActividadBarra[] {
    const conFechas = this.actividades
      .filter((item) => item.fecha_inicio && item.fecha_fin)
      .map((item) => ({
        item,
        inicio: this.parseFecha(item.fecha_inicio),
        fin: this.parseFecha(item.fecha_fin)
      }))
      .filter((item) => item.inicio && item.fin)
      .map((item) => ({
        ...item,
        inicio: item.inicio as Date,
        fin: item.fin as Date
      }));

    if (!conFechas.length) {
      return [];
    }

    const rango = this.obtenerRangoFechasGantt(conFechas);
    const minInicio = rango.minInicio;
    const maxFin = rango.maxFin;
    const totalMs = Math.max(maxFin.getTime() - minInicio.getTime(), 24 * 60 * 60 * 1000);

    return conFechas
      .sort((a, b) => a.inicio.getTime() - b.inicio.getTime())
      .map((x) => {
        const leftPct = ((x.inicio.getTime() - minInicio.getTime()) / totalMs) * 100;
        const widthPct = Math.max(((x.fin.getTime() - x.inicio.getTime()) / totalMs) * 100, 2);

        return {
          item: x.item,
          inicioLabel: this.formatearFecha(x.item.fecha_inicio),
          finLabel: this.formatearFecha(x.item.fecha_fin),
          leftPct,
          widthPct,
          estadoClase: this.claseEstado(x.item)
        };
      });
  }

  get marcasMesGantt(): MesMarca[] {
    const conFechas = this.actividades
      .filter((item) => item.fecha_inicio && item.fecha_fin)
      .map((item) => ({
        inicio: this.parseFecha(item.fecha_inicio),
        fin: this.parseFecha(item.fecha_fin)
      }))
      .filter((item) => item.inicio && item.fin)
      .map((item) => ({
        inicio: item.inicio as Date,
        fin: item.fin as Date
      }));

    if (!conFechas.length) {
      return [];
    }

    const { minInicio, maxFin } = this.obtenerRangoFechasGantt(conFechas);
    const totalMs = Math.max(maxFin.getTime() - minInicio.getTime(), 24 * 60 * 60 * 1000);

    const marcas: MesMarca[] = [];
    const mesesPaso = this.obtenerPasoMeses(this.escalaSeleccionada);

    let cursor: Date;
    if (this.escalaSeleccionada === 'semana') {
      cursor = new Date(minInicio);
      const dia = cursor.getDay();
      const ajusteALunes = dia === 0 ? -6 : 1 - dia;
      cursor.setDate(cursor.getDate() + ajusteALunes);
    } else {
      const baseMes = minInicio.getMonth();
      const mesAlineado = Math.floor(baseMes / mesesPaso) * mesesPaso;
      cursor = new Date(minInicio.getFullYear(), mesAlineado, 1);
    }

    const limite = this.escalaSeleccionada === 'semana'
      ? new Date(maxFin)
      : new Date(maxFin.getFullYear(), maxFin.getMonth(), 1);

    let ultimoLabelPct = -100;
    const minimoEspacio = this.escalaSeleccionada === 'semana' ? 9 : 12;

    while (cursor.getTime() <= limite.getTime()) {
      const leftPct = ((cursor.getTime() - minInicio.getTime()) / totalMs) * 100;
      const leftNormalizado = Math.max(0, Math.min(leftPct, 100));

      const mostrarLabel = marcas.length === 0 || leftNormalizado - ultimoLabelPct >= minimoEspacio;
      if (mostrarLabel) {
        ultimoLabelPct = leftNormalizado;
      }

      const label = this.construirLabelEscala(cursor, mesesPaso, this.escalaSeleccionada);

      marcas.push({
        label,
        leftPct: leftNormalizado,
        mostrarLabel
      });

      if (this.escalaSeleccionada === 'semana') {
        cursor.setDate(cursor.getDate() + 7);
      } else {
        cursor.setMonth(cursor.getMonth() + mesesPaso);
      }
    }

    return marcas;
  }

  get marcasSemanaGantt(): SemanaMarca[] {
    if (this.escalaSeleccionada !== 'mes') {
      return [];
    }

    const conFechas = this.actividades
      .filter((item) => item.fecha_inicio && item.fecha_fin)
      .map((item) => ({
        inicio: this.parseFecha(item.fecha_inicio),
        fin: this.parseFecha(item.fecha_fin)
      }))
      .filter((item) => item.inicio && item.fin)
      .map((item) => ({
        inicio: item.inicio as Date,
        fin: item.fin as Date
      }));

    if (!conFechas.length) {
      return [];
    }

    const { minInicio, maxFin } = this.obtenerRangoFechasGantt(conFechas);
    const rangoDias = (maxFin.getTime() - minInicio.getTime()) / (24 * 60 * 60 * 1000);
    if (rangoDias > 420) {
      return [];
    }

    const totalMs = Math.max(maxFin.getTime() - minInicio.getTime(), 24 * 60 * 60 * 1000);

    const cursor = new Date(minInicio);
    const dia = cursor.getDay();
    const ajusteALunes = dia === 0 ? -6 : 1 - dia;
    cursor.setDate(cursor.getDate() + ajusteALunes);

    const marcas: SemanaMarca[] = [];
    while (cursor.getTime() <= maxFin.getTime()) {
      const leftPct = ((cursor.getTime() - minInicio.getTime()) / totalMs) * 100;
      if (leftPct > 0 && leftPct < 100) {
        marcas.push({ leftPct });
      }
      cursor.setDate(cursor.getDate() + 7);
    }

    return marcas;
  }

  formatearFecha(valor: string | null): string {
    if (!valor) {
      return '-';
    }

    const fecha = this.parseFecha(valor);
    if (!fecha) {
      return valor;
    }

    if (Number.isNaN(fecha.getTime())) {
      return valor;
    }

    return fecha.toLocaleDateString('es-CO');
  }

  private cargarProyecto(): void {
    if (!this.proyectoId) {
      return;
    }

    this.proyectosService.obtenerProyecto(this.proyectoId).subscribe({
      next: (proyecto) => {
        this.tituloProyecto = proyecto.titulo || '';
      }
    });
  }

  private cargarActividades(): void {
    if (!this.proyectoId) {
      return;
    }

    this.cargando = true;

    this.proyectosService.listarActividadesProyecto(this.proyectoId).subscribe({
      next: (items) => {
        this.cargando = false;
        this.actividades = (items || []).map((item) => ({
          ...item,
          isNew: false,
          isDirty: false,
          archivoEntregaLocal: null
        }));
      },
      error: (error: HttpErrorResponse) => {
        this.cargando = false;
        this.error = this.obtenerMensajeError(error, 'No se pudieron cargar las actividades.');
      }
    });
  }

  private parseFecha(valor: string | null): Date | null {
    if (!valor) {
      return null;
    }

    // Evita desfase por zona horaria al parsear fechas tipo YYYY-MM-DD.
    const soloFecha = String(valor).slice(0, 10);
    const match = soloFecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const fechaLocal = new Date(year, month - 1, day, 12, 0, 0, 0);

      if (!Number.isNaN(fechaLocal.getTime())) {
        return fechaLocal;
      }
    }

    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) {
      return null;
    }

    return fecha;
  }

  private claseEstado(item: ActividadProyectoItem): string {
    const estadoActividad = String(item.estado || '').toLowerCase();
    const estadoDocumento = String(item.estado_documento_entrega || '').toLowerCase();
    const tieneDocumento = !!String(item.documento_entrega || '').trim();

    if (
      estadoActividad.includes('complet') ||
      estadoActividad.includes('final') ||
      (tieneDocumento && !estadoDocumento.includes('rechaz')) ||
      estadoDocumento.includes('aprob') ||
      estadoDocumento.includes('cargado')
    ) {
      return 'ok';
    }

    if (estadoActividad.includes('progreso')) {
      return 'progress';
    }

    if (estadoActividad.includes('bloque')) {
      return 'blocked';
    }

    return 'pending';
  }

  private obtenerRangoFechasGantt(conFechas: Array<{ inicio: Date; fin: Date }>): { minInicio: Date; maxFin: Date } {
    const minInicio = new Date(Math.min(...conFechas.map((x) => x.inicio.getTime())));
    const maxFin = new Date(Math.max(...conFechas.map((x) => x.fin.getTime())));
    return { minInicio, maxFin };
  }

  private obtenerPasoMeses(escala: EscalaGantt): number {
    if (escala === 'bimestre') {
      return 2;
    }

    if (escala === 'trimestre') {
      return 3;
    }

    if (escala === 'semestre') {
      return 6;
    }

    return 1;
  }

  private construirLabelEscala(inicio: Date, pasoMeses: number, escala: EscalaGantt): string {
    if (escala === 'semana') {
      const numeroSemana = this.obtenerNumeroSemana(inicio);
      return `Sem ${numeroSemana} ${inicio.getFullYear()}`;
    }

    if (pasoMeses === 1) {
      return inicio.toLocaleDateString('es-CO', { month: 'short', year: 'numeric' });
    }

    const fin = new Date(inicio.getFullYear(), inicio.getMonth() + pasoMeses - 1, 1);
    const inicioTxt = inicio.toLocaleDateString('es-CO', { month: 'short' });
    const finTxt = fin.toLocaleDateString('es-CO', { month: 'short' });
    return `${inicioTxt}-${finTxt} ${fin.getFullYear()}`;
  }

  private obtenerNumeroSemana(fecha: Date): number {
    const date = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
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

  private obtenerUrlDocumentoActividad(actividad: ActividadLocal): string | null {
    if (actividad.archivoEntregaLocal) {
      return URL.createObjectURL(actividad.archivoEntregaLocal);
    }

    const ruta = String(actividad.url_documento_entrega || actividad.documento_entrega || '').trim();
    if (!ruta) {
      return null;
    }

    return this.construirUrlArchivo(ruta);
  }

  private obtenerNombreDocumentoActividad(actividad: ActividadLocal): string {
    if (actividad.archivoEntregaLocal?.name) {
      return actividad.archivoEntregaLocal.name;
    }

    const ruta = String(actividad.url_documento_entrega || actividad.documento_entrega || '').trim();
    if (!ruta) {
      return 'documento';
    }

    const limpia = ruta.split('?')[0].split('#')[0];
    const partes = limpia.replace(/\\/g, '/').split('/').filter(Boolean);
    return partes[partes.length - 1] || 'documento';
  }

  private obtenerExtensionDocumentoActividad(actividad: ActividadLocal): string {
    const nombre = this.obtenerNombreDocumentoActividad(actividad).toLowerCase();
    const partes = nombre.split('.');
    return partes.length > 1 ? partes[partes.length - 1] : '';
  }

  private liberarUrlTemporalActividad(actividad: ActividadLocal, url: string): void {
    if (!actividad.archivoEntregaLocal || !url.startsWith('blob:')) {
      return;
    }

    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  private construirUrlArchivo(ruta: string): string {
    if (ruta.startsWith('http://') || ruta.startsWith('https://') || ruta.startsWith('data:') || ruta.startsWith('blob:')) {
      return ruta;
    }

    const base = environment.api.filesBaseUrl.replace(/\/$/, '');
    const rutaNormalizada = String(ruta || '').replace(/\\/g, '/').trim();

    if (rutaNormalizada.startsWith('/files/') || rutaNormalizada.startsWith('/files-matriz/') || rutaNormalizada.startsWith('/files-documentos/')) {
      return this.codificarRutaUrl(rutaNormalizada);
    }

    if (rutaNormalizada.startsWith('files/') || rutaNormalizada.startsWith('files-matriz/') || rutaNormalizada.startsWith('files-documentos/')) {
      return `/${this.codificarRutaUrl(rutaNormalizada).replace(/^\/+/, '')}`;
    }

    if (
      rutaNormalizada.includes('/carpeta_matriz_documentos/') ||
      rutaNormalizada.startsWith('carpeta_matriz_documentos/')
    ) {
      const rutaMatriz = rutaNormalizada
        .replace(/^.*carpeta_matriz_documentos\//, '')
        .replace(/^\/?carpeta_matriz_documentos\//, '')
        .replace(/^\/+/, '');

      return `${base.replace('/files', '/files-matriz')}/${this.codificarRutaUrl(rutaMatriz).replace(/^\/+/, '')}`;
    }

    const limpia = rutaNormalizada.replace(/^\/+/, '').replace(/^uploads\//, '');
    return `${base}/${this.codificarRutaUrl(limpia).replace(/^\/+/, '')}`;
  }

  private codificarRutaUrl(ruta: string): string {
    const [rutaSinHash, hash = ''] = String(ruta || '').split('#', 2);
    const [path, query = ''] = rutaSinHash.split('?', 2);
    const codificada = path
      .split('/')
      .map((segmento) => {
        if (!segmento) {
          return segmento;
        }

        try {
          return encodeURIComponent(decodeURIComponent(segmento));
        } catch {
          return encodeURIComponent(segmento);
        }
      })
      .join('/');

    return `${codificada}${query ? `?${query}` : ''}${hash ? `#${hash}` : ''}`;
  }

  private liberarVisorDocumento(): void {
    if (this.visorDocumentoUrlTemporal) {
      URL.revokeObjectURL(this.visorDocumentoUrlTemporal);
      this.visorDocumentoUrlTemporal = null;
    }

    this.actividadVistaPrevia = null;
    this.documentoVistaPreviaSegura = null;
    this.documentoVistaPrevia = null;
  }
}
