import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { environment } from '../../../../environments/environment';
import {
  ProyectosService,
  SoporteProyectoArchivo,
  SoporteProyectoPayload,
  SoporteProyectoRegistro
} from '../../../services/proyectos.service';

type EstadoDocumento = string;

interface DocumentoSoporteItem {
  id: string;
  nombre: string;
  archivoLocal: File | null;
  archivoLocalUrl: string | null;
  archivoRemoto: string | null;
  fecha: string;
  estado: EstadoDocumento;
}

interface ModuloSoporte {
  modulo: string;
  tabla: string;
  nombre: string;
  descripcion: string;
  existeRegistro: boolean;
  habilitado: boolean;
  fecha: string;
  estado: EstadoDocumento;
  documentosLocales: DocumentoSoporteItem[];
  documentosRemotos: DocumentoSoporteItem[];
  documentoActivoId: string | null;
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
  vistaPreviaUrl: string | null = null;

  readonly estados: EstadoDocumento[] = ['Pendiente', 'CARGADO', 'En revision', 'Aprobado', 'Rechazado'];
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
    private http: HttpClient,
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
    this.liberarVistaPrevia();

    this.modulos.forEach((modulo) => {
      modulo.documentosLocales.forEach((documento) => {
        if (documento.archivoLocalUrl) {
          URL.revokeObjectURL(documento.archivoLocalUrl);
        }
      });
    });
  }

  volverAlListado(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  irAHome(): void {
    this.router.navigate(['/home']);
  }

  seleccionarArchivo(modulo: ModuloSoporte, event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input?.files?.[0] ?? null;

    if (!archivo) {
      return;
    }

    this.asignarArchivo(modulo, archivo);
    input.value = '';
  }

  seleccionarModulo(modulo: ModuloSoporte): void {
    this.moduloSeleccionadoId = modulo.modulo;
    this.sincronizarDocumentoActivo(modulo);
    this.actualizarVistaPrevia();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  onDragEnter(event: DragEvent, modulo: ModuloSoporte): void {
    event.preventDefault();
    event.stopPropagation();
    modulo.enArrastre = true;
  }

  onDragLeave(event: DragEvent, modulo: ModuloSoporte): void {
    event.preventDefault();
    event.stopPropagation();
    modulo.enArrastre = false;
  }

  onDrop(event: DragEvent, modulo: ModuloSoporte): void {
    event.preventDefault();
    event.stopPropagation();
    modulo.enArrastre = false;

    const archivo = event.dataTransfer?.files?.[0] ?? null;
    if (!archivo) {
      return;
    }

    this.asignarArchivo(modulo, archivo);
  }

  quitarArchivoLocal(modulo: ModuloSoporte, documentoId: string): void {
    const indice = modulo.documentosLocales.findIndex((documento) => documento.id === documentoId);
    if (indice < 0) {
      return;
    }

    const [documento] = modulo.documentosLocales.splice(indice, 1);
    if (documento?.archivoLocalUrl) {
      URL.revokeObjectURL(documento.archivoLocalUrl);
    }

    modulo.habilitado = this.obtenerDocumentosModulo(modulo).length > 0;
    modulo.exito = '';
    this.sincronizarDocumentoActivo(modulo);
    this.actualizarVistaPrevia();
  }

  seleccionarDocumento(modulo: ModuloSoporte, documentoId: string): void {
    this.moduloSeleccionadoId = modulo.modulo;
    modulo.documentoActivoId = documentoId;
    this.actualizarVistaPrevia();
  }

  previsualizarDocumento(documento: DocumentoSoporteItem | null): void {
    const url = this.obtenerUrlDocumento(documento);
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

    const documentoLocal = modulo.documentosLocales[0] ?? null;
    const tieneDocumentosRemotos = modulo.documentosRemotos.length > 0;
    const tieneMetadata = this.moduloTieneMetadata(modulo);

    if (!documentoLocal && !tieneDocumentosRemotos && !tieneMetadata) {
      modulo.error = 'Debes adjuntar un documento o diligenciar metadatos antes de guardar.';
      return;
    }

    const payload: SoporteProyectoPayload = {
      tipoDocumento: modulo.modulo,
      tabla: modulo.tabla,
      fechaDocumento: modulo.fecha || documentoLocal?.fecha || null,
      estadoDocumento: modulo.estado || documentoLocal?.estado || null,
      valorDocumento: documentoLocal ? true : undefined,
      archivo: documentoLocal?.archivoLocal ?? null
    };

    modulo.guardando = true;

    this.proyectosService.guardarDocumentacionSoporte(this.proyectoId, payload, modulo.existeRegistro).subscribe({
      next: () => {
        this.liberarDocumentosLocales(modulo);
        modulo.guardando = false;
        this.recargarModuloDesdeServidor(modulo.modulo, documentoLocal ? 'Documento guardado correctamente.' : 'Metadatos actualizados correctamente.');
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

  trackByDocumento(_: number, documento: DocumentoSoporteItem): string {
    return documento.id;
  }

  documentosModulo(modulo: ModuloSoporte): DocumentoSoporteItem[] {
    return this.obtenerDocumentosModulo(modulo);
  }

  totalDocumentosModulo(modulo: ModuloSoporte): number {
    return this.obtenerDocumentosModulo(modulo).length;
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
    return this.vistaPreviaUrl || this.obtenerUrlDocumento(this.documentoSeleccionadoActual);
  }

  get urlDocumentoSeguro(): SafeResourceUrl | null {
    const url = this.urlDocumentoSeleccionado;
    if (!url) {
      return null;
    }

    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  get nombreDocumentoSeleccionado(): string {
    const documento = this.documentoSeleccionadoActual;
    if (!documento) {
      return 'Sin modulo seleccionado';
    }

    return documento.nombre || 'Sin documento cargado';
  }

  get extensionDocumentoSeleccionado(): string {
    const documento = this.documentoSeleccionadoActual;
    if (!documento) {
      return '-';
    }

    const nombre = documento.nombre || '';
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
    const documento = this.documentoSeleccionadoActual;
    if (!documento) {
      return false;
    }

    if (documento.archivoLocal) {
      return documento.archivoLocal.type.startsWith('image/');
    }

    return this.esExtensionImagen(documento.archivoRemoto);
  }

  get esPdfSeleccionado(): boolean {
    const documento = this.documentoSeleccionadoActual;
    if (!documento) {
      return false;
    }

    if (documento.archivoLocal) {
      return documento.archivoLocal.type === 'application/pdf';
    }

    const ruta = (documento.archivoRemoto || documento.nombre || '').toLowerCase();
    return ruta.endsWith('.pdf');
  }

  get sePuedePrevisualizarEmbebido(): boolean {
    return this.esImagenSeleccionada || this.esPdfSeleccionado;
  }

  extensionModulo(modulo: ModuloSoporte): string {
    const documento = this.obtenerDocumentosModulo(modulo)[0];
    const nombre = documento?.nombre || '';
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

  siglaDocumento(documento: DocumentoSoporteItem): string {
    return this.obtenerSiglaTipo(this.extensionDocumento(documento));
  }

  extensionDocumento(documento: DocumentoSoporteItem | null): string {
    const nombre = documento?.nombre || '';
    const partes = nombre.split('.');
    if (partes.length < 2) {
      return 'file';
    }

    return partes[partes.length - 1].toLowerCase();
  }

  get progresoDocumentacion(): number {
    const total = this.modulos.length;
    if (!total) {
      return 0;
    }

    const conDocumento = this.modulos.filter((modulo) => this.obtenerDocumentosModulo(modulo).length > 0).length;
    return Math.round((conDocumento / total) * 100);
  }

  get totalDocumentosSeleccionados(): number {
    const modulo = this.moduloSeleccionado;
    if (!modulo) {
      return 0;
    }

    return this.obtenerDocumentosModulo(modulo).length;
  }

  get documentoSeleccionadoActual(): DocumentoSoporteItem | null {
    const modulo = this.moduloSeleccionado;
    if (!modulo) {
      return null;
    }

    const documentos = this.obtenerDocumentosModulo(modulo);
    if (!documentos.length) {
      return null;
    }

    return documentos.find((documento) => documento.id === modulo.documentoActivoId) || documentos[0];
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
        this.actualizarVistaPrevia();
      },
      error: () => {
        this.cargando = false;
      }
    });
  }

  private aplicarRegistros(registros: SoporteProyectoRegistro[]): void {
    const mapaPorTipo = new Map<string, SoporteProyectoRegistro>();
    const mapaPorTabla = new Map<string, SoporteProyectoRegistro>();

    this.modulos.forEach((modulo) => {
      modulo.documentosRemotos = [];
      modulo.documentoActivoId = null;
      modulo.existeRegistro = false;
      modulo.habilitado = false;
    });

    registros.forEach((registro) => {
      if (!registro) {
        return;
      }

      if (registro.tipoDocumento) {
        mapaPorTipo.set(registro.tipoDocumento, registro);
      }

      if (registro.tabla) {
        mapaPorTabla.set(registro.tabla, registro);
      }
    });

    this.modulos.forEach((modulo) => {
      const registro = mapaPorTipo.get(modulo.modulo) ?? mapaPorTipo.get(modulo.tabla) ?? mapaPorTabla.get(modulo.tabla);
      if (!registro) {
        return;
      }

      modulo.existeRegistro = registro.existeRegistro;
      modulo.habilitado = !!registro.documento || !!registro.valorDocumento;
      modulo.fecha = registro.fechaDocumento ? String(registro.fechaDocumento).slice(0, 10) : '';
      modulo.estado = this.esEstadoValido(registro.estadoDocumento) ? registro.estadoDocumento : 'Pendiente';
      modulo.documentosRemotos = this.crearDocumentosRemotos(registro);
      this.sincronizarDocumentoActivo(modulo);
    });
  }

  private asignarArchivo(modulo: ModuloSoporte, archivo: File): void {
    this.liberarDocumentosLocales(modulo);
    modulo.documentosLocales = [this.crearDocumentoLocal(archivo, modulo)];
    modulo.habilitado = true;
    modulo.error = '';
    modulo.exito = '';
    this.sincronizarDocumentoActivo(modulo, modulo.documentosLocales[0]?.id ?? null);
      this.actualizarVistaPrevia();
  }

  private crearModulo(modulo: string, tabla: string, nombre: string, descripcion: string): ModuloSoporte {
    return {
      modulo,
      tabla,
      nombre,
      descripcion,
      existeRegistro: false,
      habilitado: false,
      fecha: '',
      estado: 'Pendiente',
      documentosLocales: [],
      documentosRemotos: [],
      documentoActivoId: null,
      guardando: false,
      error: '',
      exito: '',
      enArrastre: false
    };
  }

  private esEstadoValido(estado: string | null): estado is EstadoDocumento {
    return !!String(estado || '').trim();
  }

  private construirUrlArchivo(ruta: string): string {
    if (ruta.startsWith('http://') || ruta.startsWith('https://') || ruta.startsWith('data:')) {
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

  private obtenerUrlDocumento(documento: DocumentoSoporteItem | null): string | null {
    if (!documento) {
      return null;
    }

    if (documento.archivoLocalUrl) {
      return documento.archivoLocalUrl;
    }

    if (!documento.archivoRemoto) {
      return null;
    }

    return this.construirUrlArchivo(documento.archivoRemoto);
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

  private obtenerDocumentosModulo(modulo: ModuloSoporte): DocumentoSoporteItem[] {
    return [...modulo.documentosLocales, ...modulo.documentosRemotos];
  }

  private sincronizarDocumentoActivo(modulo: ModuloSoporte, preferidoId: string | null = null): void {
    const documentos = this.obtenerDocumentosModulo(modulo);
    if (!documentos.length) {
      modulo.documentoActivoId = null;
      return;
    }

    if (preferidoId && documentos.some((documento) => documento.id === preferidoId)) {
      modulo.documentoActivoId = preferidoId;
      return;
    }

    if (modulo.documentoActivoId && documentos.some((documento) => documento.id === modulo.documentoActivoId)) {
      return;
    }

    modulo.documentoActivoId = documentos[0].id;
  }

  private crearDocumentoLocal(archivo: File, modulo: ModuloSoporte): DocumentoSoporteItem {
    return {
      id: `local-${modulo.modulo}-${crypto.randomUUID()}`,
      nombre: archivo.name,
      archivoLocal: archivo,
      archivoLocalUrl: URL.createObjectURL(archivo),
      archivoRemoto: null,
      fecha: modulo.fecha,
      estado: modulo.estado
    };
  }

  private crearDocumentoRemoto(registro: SoporteProyectoRegistro, index: number): DocumentoSoporteItem {
    return this.crearDocumentoRemotoDesdeArchivo(
      {
        nombre: '',
        ruta: registro.documento,
        url: null
      },
      registro,
      index
    );
  }

  private crearDocumentosRemotos(registro: SoporteProyectoRegistro): DocumentoSoporteItem[] {
    if (Array.isArray(registro.archivos) && registro.archivos.length > 0) {
      return registro.archivos.map((archivo, index) => this.crearDocumentoRemotoDesdeArchivo(archivo, registro, index));
    }

    if (!registro.documento) {
      return [];
    }

    return [this.crearDocumentoRemoto(registro, 0)];
  }

  private crearDocumentoRemotoDesdeArchivo(
    archivo: SoporteProyectoArchivo,
    registro: SoporteProyectoRegistro,
    index: number
  ): DocumentoSoporteItem {
    const ruta = archivo.url || archivo.ruta || registro.documento || `documento-${index}`;
    const partes = ruta.split('/');
    const nombre = archivo.nombre || partes[partes.length - 1] || ruta;

    return {
      id: `remoto-${registro.tipoDocumento}-${index}-${ruta}`,
      nombre,
      archivoLocal: null,
      archivoLocalUrl: null,
      archivoRemoto: ruta,
      fecha: registro.fechaDocumento ? String(registro.fechaDocumento).slice(0, 10) : '',
      estado: this.esEstadoValido(registro.estadoDocumento) ? registro.estadoDocumento : 'Pendiente'
    };
  }

  private moduloTieneMetadata(modulo: ModuloSoporte): boolean {
    return !!modulo.fecha || this.normalizarTexto(modulo.estado) !== 'pendiente';
  }

  private liberarDocumentosLocales(modulo: ModuloSoporte): void {
    modulo.documentosLocales.forEach((documento) => {
      if (documento.archivoLocalUrl) {
        URL.revokeObjectURL(documento.archivoLocalUrl);
      }
    });

    modulo.documentosLocales = [];
    this.actualizarVistaPrevia();
  }

  private recargarModuloDesdeServidor(moduloId: string, mensajeExito: string): void {
    if (!this.proyectoId) {
      return;
    }

    this.proyectosService.obtenerDocumentacionSoporte(this.proyectoId).subscribe({
      next: (registros) => {
        this.aplicarRegistros(registros || []);
        const modulo = this.modulos.find((item) => item.modulo === moduloId);
        if (modulo) {
          modulo.exito = mensajeExito;
          modulo.error = '';
        }
        this.actualizarVistaPrevia();
      },
      error: () => {
        const modulo = this.modulos.find((item) => item.modulo === moduloId);
        if (modulo) {
          modulo.exito = mensajeExito;
        }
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

  private normalizarTexto(valor: string): string {
    return String(valor || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private actualizarVistaPrevia(): void {
    const documento = this.documentoSeleccionadoActual;

    this.liberarVistaPrevia();

    if (!documento) {
      return;
    }

    if (documento.archivoLocalUrl) {
      this.vistaPreviaUrl = documento.archivoLocalUrl;
      return;
    }

    const url = this.obtenerUrlDocumento(documento);
    if (!url) {
      return;
    }

    if (!this.puedeIntentarVistaPreviaRemota(documento, url)) {
      this.vistaPreviaUrl = url;
      return;
    }

    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        if (this.documentoSeleccionadoActual?.id !== documento.id) {
          return;
        }

        this.liberarVistaPrevia();
        this.vistaPreviaUrl = URL.createObjectURL(blob);
      },
      error: () => {
        if (this.documentoSeleccionadoActual?.id !== documento.id) {
          return;
        }

        this.vistaPreviaUrl = url;
      }
    });
  }

  private liberarVistaPrevia(): void {
    if (this.vistaPreviaUrl && this.vistaPreviaUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.vistaPreviaUrl);
    }

    this.vistaPreviaUrl = null;
  }

  private puedeIntentarVistaPreviaRemota(documento: DocumentoSoporteItem, url: string): boolean {
    if (documento.archivoLocal) {
      return false;
    }

    if (!(this.esImagenSeleccionada || this.esPdfSeleccionado)) {
      return false;
    }

    return url.startsWith('http://') || url.startsWith('https://');
  }
}
