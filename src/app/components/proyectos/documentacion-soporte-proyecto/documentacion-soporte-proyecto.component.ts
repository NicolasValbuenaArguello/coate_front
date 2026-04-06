import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { environment } from '../../../../environments/environment';
import {
  ProyectosService,
  SoporteProyectoPayload,
  SoporteProyectoRegistro
} from '../../../services/proyectos.service';

type EstadoDocumento = 'Pendiente' | 'En revision' | 'Aprobado' | 'Rechazado';

interface ModuloSoporte {
  modulo: string;
  tabla: string;
  nombre: string;
  descripcion: string;
  habilitado: boolean;
  fecha: string;
  estado: EstadoDocumento;
  archivoLocal: File | null;
  archivoRemoto: string | null;
  archivoLocalUrl: string | null;
  guardando: boolean;
  error: string;
  exito: string;
  enArrastre: boolean;
}

@Component({
  selector: 'app-documentacion-soporte-proyecto',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './documentacion-soporte-proyecto.component.html',
  styleUrls: ['./documentacion-soporte-proyecto.component.css']
})
export class DocumentacionSoporteProyectoComponent implements OnInit, OnDestroy {
  proyectoId: number | null = null;
  tituloProyecto = '';
  cargando = false;
  mensajeGlobal = '';
  terminoBusquedaModulo = '';

  readonly estados: EstadoDocumento[] = ['Pendiente', 'En revision', 'Aprobado', 'Rechazado'];
  moduloSeleccionadoId = 'acta_cierre';

  readonly modulos: ModuloSoporte[] = [
    this.crearModulo('acta_cierre', 'acta_cierre_proyecto', 'Acta de cierre', 'Cierre oficial del proyecto.'),
    this.crearModulo('informe_final', 'informe_final_proyecto', 'Informe final', 'Informe final consolidado.'),
    this.crearModulo('procedimientos', 'procediemientos_corrspondientes', 'Procedimientos correspondientes', 'Procedimientos aplicables al proyecto.'),
    this.crearModulo('manual_ensamblador', 'manual_ensamblador', 'Manual ensamblador', 'Manual tecnico de ensamblaje.'),
    this.crearModulo('manual_usuario_final', 'manual_usuario_final', 'Manual usuario final', 'Guia de uso para usuario final.'),
    this.crearModulo('encuesta_unidad_usuario_final', 'encuesta_unidad_usuario_final', 'Encuesta unidad usuario final', 'Encuesta de satisfaccion y resultados.'),
    this.crearModulo('capacitacion_usuario_final', 'capacitacion_usuario_final', 'Capacitacion usuario final', 'Evidencias de capacitacion al usuario final.'),
    this.crearModulo('presupuesto', 'presupuesto_proyecto', 'Presupuesto del proyecto', 'Soporte presupuestal del proyecto y su actualizacion.'),
    this.crearModulo('paquete_tecnico', 'paquete_tecnico_proyecto', 'Paquete tecnico', 'Documentacion tecnica de entrega.'),
    this.crearModulo('documento_entrega', 'documento_entrega_proyecto', 'Documento de entrega', 'Soporte de entrega del proyecto.'),
    this.crearModulo('compromiso_confidencialidad', 'compromiso_confidencialidad_proyecto', 'Compromiso de confidencialidad', 'Compromiso firmado de confidencialidad.'),
    this.crearModulo('cesion_derechos', 'cesion_derechos_proyecto', 'Cesion de derechos', 'Cesion y autorizaciones legales.'),
    this.crearModulo('seguimiento_mensual', 'seguimiento_proyecto_mensual', 'Seguimiento mensual', 'Informe de avance mensual.'),
    this.crearModulo('control_cambios', 'control_cambios_proyecto', 'Control de cambios', 'Trazabilidad de cambios del proyecto.'),
    this.crearModulo('lecciones_aprendidas', 'elaboracion_formato_leciones_aprendidas', 'Lecciones aprendidas', 'Formato de lecciones aprendidas.'),
    this.crearModulo('pruebas_entorno_real_trl6', 'pruebas_entorno_real_trl6', 'Pruebas entorno real TRL6', 'Evidencias de pruebas en entorno real.'),
    this.crearModulo('pruebas_entorno_cercano_trl5', 'pruebas_entorno_cercano_real_trl5', 'Pruebas entorno cercano real TRL5', 'Evidencias de pruebas en entorno cercano a real.'),
    this.crearModulo('pruebas_entorno_controlado_trl5', 'pruebas_entorno_controlado_trl5', 'Pruebas entorno controlado TRL5', 'Evidencias de pruebas en entorno controlado.'),
    this.crearModulo('pruebas_laboratorio_componentes_trl4', 'pruebas_laboratorio_componetes_trl4', 'Pruebas laboratorio componentes TRL4', 'Evidencias de laboratorio sobre componentes.'),
    this.crearModulo('pruebas_laboratorio_informe_trl3', 'pruebas_laboratorio_informe_analisis_trl3', 'Pruebas laboratorio informe analisis TRL3', 'Resultados de analisis de laboratorio.'),
    this.crearModulo('definicion_tecnica_trl2', 'definicion_tecnica_solucion_trl2', 'Definicion tecnica solucion TRL2', 'Definicion tecnica de la solucion.'),
    this.crearModulo('acta_validacion', 'acta_validacion_proyecto', 'Acta de validacion', 'Acta de validacion del proyecto.'),
    this.crearModulo('acta_inicio', 'acta_inicio_proyecto', 'Acta de inicio', 'Acta oficial de inicio.'),
    this.crearModulo('formato_formulacion', 'formato_formulacion_proyecto', 'Formato de formulacion', 'Formato base de formulacion del proyecto.')
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private proyectosService: ProyectosService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));

    if (!idParam || Number.isNaN(idParam)) {
      this.mensajeGlobal = 'No se pudo identificar el proyecto para cargar la documentacion.';
      return;
    }

    this.proyectoId = idParam;
    this.cargarProyectoBase();
    this.cargarSoportesRegistrados();
  }

  ngOnDestroy(): void {
    this.modulos.forEach((modulo) => {
      if (modulo.archivoLocalUrl) {
        URL.revokeObjectURL(modulo.archivoLocalUrl);
      }
    });
  }

  volverAlListado(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  seleccionarArchivo(modulo: ModuloSoporte, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0] ?? null;

    if (!file) {
      return;
    }

    this.asignarArchivo(modulo, file);
    input.value = '';
  }

  seleccionarModulo(modulo: ModuloSoporte): void {
    this.moduloSeleccionadoId = modulo.modulo;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDragEnter(event: DragEvent, modulo: ModuloSoporte): void {
    event.preventDefault();
    modulo.enArrastre = true;
  }

  onDragLeave(event: DragEvent, modulo: ModuloSoporte): void {
    event.preventDefault();
    modulo.enArrastre = false;
  }

  onDrop(event: DragEvent, modulo: ModuloSoporte): void {
    event.preventDefault();
    modulo.enArrastre = false;

    const file = event.dataTransfer?.files?.[0] ?? null;
    if (!file) {
      return;
    }

    this.asignarArchivo(modulo, file);
  }

  quitarArchivoLocal(modulo: ModuloSoporte): void {
    if (modulo.archivoLocalUrl) {
      URL.revokeObjectURL(modulo.archivoLocalUrl);
    }

    modulo.archivoLocal = null;
    modulo.archivoLocalUrl = null;
    modulo.habilitado = !!modulo.archivoRemoto;
    modulo.exito = '';
  }

  previsualizarArchivo(modulo: ModuloSoporte): void {
    const url = this.obtenerUrlDocumento(modulo);
    if (!url) {
      return;
    }

    window.open(url, '_blank', 'noopener');
  }

  guardarModulo(modulo: ModuloSoporte): void {
    if (!this.proyectoId) {
      return;
    }

    modulo.error = '';
    modulo.exito = '';

    if (!modulo.archivoLocal && !modulo.archivoRemoto) {
      modulo.error = 'Debes adjuntar un documento antes de guardar.';
      return;
    }

    const payload: SoporteProyectoPayload = {
      modulo: modulo.modulo,
      tabla: modulo.tabla,
      habilitado: !!modulo.archivoLocal || !!modulo.archivoRemoto,
      fecha: modulo.fecha || null,
      estado: modulo.estado,
      documento: modulo.archivoLocal
    };

    modulo.guardando = true;

    this.proyectosService.guardarDocumentacionSoporte(this.proyectoId, payload).subscribe({
      next: (respuesta) => {
        modulo.guardando = false;
        modulo.exito = 'Documento guardado correctamente.';
        modulo.archivoRemoto = respuesta?.documento ?? modulo.archivoRemoto;
        modulo.habilitado = true;

        if (modulo.archivoLocalUrl) {
          URL.revokeObjectURL(modulo.archivoLocalUrl);
        }

        modulo.archivoLocal = null;
        modulo.archivoLocalUrl = null;
      },
      error: (error: HttpErrorResponse) => {
        modulo.guardando = false;
        modulo.error = this.obtenerMensajeError(error, 'No se pudo guardar este modulo.');
      }
    });
  }

  trackByModulo(_: number, modulo: ModuloSoporte): string {
    return modulo.modulo;
  }

  get moduloSeleccionado(): ModuloSoporte | null {
    return this.modulos.find((modulo) => modulo.modulo === this.moduloSeleccionadoId) || null;
  }

  get modulosOrdenados(): ModuloSoporte[] {
    return [...this.modulos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  }

  get modulosVisibles(): ModuloSoporte[] {
    const termino = this.normalizarTexto(this.terminoBusquedaModulo);
    if (!termino) {
      return this.modulosOrdenados;
    }

    return this.modulosOrdenados.filter((modulo) => {
      const texto = this.normalizarTexto(`${modulo.nombre} ${modulo.tabla} ${modulo.modulo}`);
      return texto.includes(termino);
    });
  }

  get resumenFiltroModulos(): string {
    return `${this.modulosVisibles.length} de ${this.modulos.length} modulos`;
  }

  get urlDocumentoSeleccionado(): string | null {
    if (!this.moduloSeleccionado) {
      return null;
    }

    return this.obtenerUrlDocumento(this.moduloSeleccionado);
  }

  get urlDocumentoSeguro(): SafeResourceUrl | null {
    const url = this.urlDocumentoSeleccionado;
    if (!url) {
      return null;
    }

    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  get nombreDocumentoSeleccionado(): string {
    const modulo = this.moduloSeleccionado;
    if (!modulo) {
      return 'Sin modulo seleccionado';
    }

    if (modulo.archivoLocal) {
      return modulo.archivoLocal.name;
    }

    return modulo.archivoRemoto || 'Sin documento cargado';
  }

  get extensionDocumentoSeleccionado(): string {
    const modulo = this.moduloSeleccionado;
    if (!modulo) {
      return '-';
    }

    const nombre = modulo.archivoLocal?.name || modulo.archivoRemoto || '';
    const partes = nombre.split('.');
    if (partes.length < 2) {
      return 'archivo';
    }

    return partes[partes.length - 1].toLowerCase();
  }

  get tipoDocumentoSeleccionado(): string {
    return this.obtenerTipoDocumento(this.extensionDocumentoSeleccionado);
  }

  get siglaDocumentoSeleccionado(): string {
    return this.obtenerSiglaTipo(this.extensionDocumentoSeleccionado);
  }

  get esImagenSeleccionada(): boolean {
    const modulo = this.moduloSeleccionado;
    if (!modulo) {
      return false;
    }

    if (modulo.archivoLocal) {
      return modulo.archivoLocal.type.startsWith('image/');
    }

    return this.esExtensionImagen(modulo.archivoRemoto);
  }

  get esPdfSeleccionado(): boolean {
    const modulo = this.moduloSeleccionado;
    if (!modulo) {
      return false;
    }

    if (modulo.archivoLocal) {
      return modulo.archivoLocal.type === 'application/pdf';
    }

    const ruta = (modulo.archivoRemoto || '').toLowerCase();
    return ruta.endsWith('.pdf');
  }

  get sePuedePrevisualizarEmbebido(): boolean {
    return this.esImagenSeleccionada || this.esPdfSeleccionado;
  }

  extensionModulo(modulo: ModuloSoporte): string {
    const nombre = modulo.archivoLocal?.name || modulo.archivoRemoto || '';
    const partes = nombre.split('.');
    if (partes.length < 2) {
      return 'file';
    }

    return partes[partes.length - 1].toLowerCase();
  }

  tipoModulo(modulo: ModuloSoporte): string {
    return this.obtenerTipoDocumento(this.extensionModulo(modulo));
  }

  siglaModulo(modulo: ModuloSoporte): string {
    return this.obtenerSiglaTipo(this.extensionModulo(modulo));
  }

  get progresoDocumentacion(): number {
    const total = this.modulos.length;
    if (!total) {
      return 0;
    }

    const conDocumento = this.modulos.filter((modulo) => !!modulo.archivoLocal || !!modulo.archivoRemoto).length;
    return Math.round((conDocumento / total) * 100);
  }

  limpiarBusquedaModulo(): void {
    this.terminoBusquedaModulo = '';
  }

  irAModuloSeleccionado(moduloId: string): void {
    if (!moduloId) {
      return;
    }

    this.moduloSeleccionadoId = moduloId;
  }

  private cargarProyectoBase(): void {
    if (!this.proyectoId) {
      return;
    }

    this.proyectosService.obtenerProyecto(this.proyectoId).subscribe({
      next: (proyecto) => {
        this.tituloProyecto = proyecto.titulo || '';
      }
    });
  }

  private cargarSoportesRegistrados(): void {
    if (!this.proyectoId) {
      return;
    }

    this.cargando = true;

    this.proyectosService.obtenerDocumentacionSoporte(this.proyectoId).subscribe({
      next: (registros) => {
        this.cargando = false;
        this.aplicarRegistros(registros || []);
      },
      error: () => {
        this.cargando = false;
      }
    });
  }

  private aplicarRegistros(registros: SoporteProyectoRegistro[]): void {
    const mapa = new Map<string, SoporteProyectoRegistro>();

    registros.forEach((registro) => {
      if (!registro?.modulo) {
        return;
      }
      mapa.set(registro.modulo, registro);
    });

    this.modulos.forEach((modulo) => {
      const registro = mapa.get(modulo.modulo);
      if (!registro) {
        return;
      }

      modulo.habilitado = !!registro.habilitado;
      modulo.fecha = registro.fecha ? String(registro.fecha).slice(0, 10) : '';
      modulo.estado = this.esEstadoValido(registro.estado) ? registro.estado : 'Pendiente';
      modulo.archivoRemoto = registro.documento || null;
    });
  }

  private asignarArchivo(modulo: ModuloSoporte, archivo: File): void {
    if (modulo.archivoLocalUrl) {
      URL.revokeObjectURL(modulo.archivoLocalUrl);
    }

    modulo.archivoLocal = archivo;
    modulo.archivoLocalUrl = URL.createObjectURL(archivo);
    modulo.habilitado = true;
    modulo.error = '';
    modulo.exito = '';
  }

  private crearModulo(modulo: string, tabla: string, nombre: string, descripcion: string): ModuloSoporte {
    return {
      modulo,
      tabla,
      nombre,
      descripcion,
      habilitado: false,
      fecha: '',
      estado: 'Pendiente',
      archivoLocal: null,
      archivoRemoto: null,
      archivoLocalUrl: null,
      guardando: false,
      error: '',
      exito: '',
      enArrastre: false
    };
  }

  private esEstadoValido(estado: string | null): estado is EstadoDocumento {
    return estado === 'Pendiente' || estado === 'En revision' || estado === 'Aprobado' || estado === 'Rechazado';
  }

  private construirUrlArchivo(ruta: string): string {
    if (ruta.startsWith('http://') || ruta.startsWith('https://') || ruta.startsWith('data:')) {
      return ruta;
    }

    const base = environment.api.filesBaseUrl.replace(/\/$/, '');
    const limpia = ruta.replace(/^\/+/, '').replace(/^uploads\//, '');

    return `${base}/${limpia}`;
  }

  private obtenerUrlDocumento(modulo: ModuloSoporte): string | null {
    if (modulo.archivoLocalUrl) {
      return modulo.archivoLocalUrl;
    }

    if (!modulo.archivoRemoto) {
      return null;
    }

    return this.construirUrlArchivo(modulo.archivoRemoto);
  }

  private esExtensionImagen(ruta: string | null): boolean {
    if (!ruta) {
      return false;
    }

    const valor = ruta.toLowerCase();
    return valor.endsWith('.png') || valor.endsWith('.jpg') || valor.endsWith('.jpeg') || valor.endsWith('.webp') || valor.endsWith('.gif');
  }

  private obtenerTipoDocumento(extension: string): string {
    const ext = (extension || '').toLowerCase();

    if (ext === 'pdf') {
      return 'PDF';
    }

    if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) {
      return 'Word';
    }

    if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) {
      return 'Excel';
    }

    if (['ppt', 'pptx', 'odp'].includes(ext)) {
      return 'Presentacion';
    }

    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)) {
      return 'Imagen';
    }

    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return 'Comprimido';
    }

    if (['txt', 'md', 'json', 'xml', 'yml', 'yaml'].includes(ext)) {
      return 'Texto';
    }

    if (ext === 'file' || !ext) {
      return 'Archivo';
    }

    return 'Otro';
  }

  private obtenerSiglaTipo(extension: string): string {
    const ext = (extension || '').toLowerCase();

    if (ext === 'pdf') {
      return 'PDF';
    }

    if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) {
      return 'DOC';
    }

    if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) {
      return 'XLS';
    }

    if (['ppt', 'pptx', 'odp'].includes(ext)) {
      return 'PPT';
    }

    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)) {
      return 'IMG';
    }

    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return 'ZIP';
    }

    if (['txt', 'md', 'json', 'xml', 'yml', 'yaml'].includes(ext)) {
      return 'TXT';
    }

    return 'FILE';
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

  private normalizarTexto(valor: string): string {
    return String(valor || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }
}
