import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import JSZip from 'jszip';

import { environment } from '../../../../../environments/environment';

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
  private readonly servidorArchivos = environment.api.filesBaseUrl.replace(/\/$/, '');
  private readonly servidorArchivosOrigen = this.obtenerOrigenServidorArchivos();

  carpetas: CarpetaMatrizItem[] = [];
  arbol: ExploradorNodo[] = [];
  nodosExpandidos = new Set<string>();
  nodoSeleccionado: string | null = null;
  nodoSeleccionadoActual: ExploradorNodo | null = null;
  cargando = false;
  guardando = false;
  cargandoDocumento = false;
  descargandoZip = false;
  errorCarga = '';
  errorGuardado = '';
  errorDocumento = '';
  errorZip = '';
  exitoGuardado = '';
  visorDocumentoAbierto = false;
  documentoVistaPrevia: ExploradorNodo | null = null;
  documentoVistaPreviaUrl: string | null = null;
  documentoVistaPreviaSegura: SafeResourceUrl | null = null;
  private documentoVistaPreviaTemporalUrl: string | null = null;

  constructor(
    private fb: FormBuilder,
    private carpetasMatrizService: CarpetasMatrizService,
    private http: HttpClient,
    private sanitizer: DomSanitizer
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
      arbol: this.carpetasMatrizService.getArbolCarpetas(),
      arbolFisico: this.carpetasMatrizService.getArbolFisicoMatriz().pipe(
        catchError(() => of([]))
      )
    }).subscribe({
      next: ({ carpetas, arbol, arbolFisico }) => {
        this.carpetas = carpetas;
        this.arbol = this.construirArbolCompleto(carpetas, arbol, arbolFisico);
        console.group('CreacionCarpetasComponent.cargarEstructura');
        console.log('carpetas backend 8004', carpetas);
        console.log('arbol logico backend 8004', arbol);
        console.log('arbol fisico backend 9000', arbolFisico);
        console.table(
          this.obtenerDocumentosDescargables(this.arbol).map((documento) => ({
            nombre: this.obtenerNombreDocumento(documento),
            ruta: documento.ruta,
            url: this.obtenerUrlDocumento(documento)
          }))
        );
        console.log('arbol completo renderizado', this.arbol);
        console.groupEnd();
        this.inicializarExpansion(this.arbol);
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

  toggleNodo(nodo: ExploradorNodo, event?: Event): void {
    event?.stopPropagation();
    this.errorDocumento = '';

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

  seleccionarDesdeArbol(nodo: ExploradorNodo): void {
    this.errorDocumento = '';
    this.seleccionarNodo(nodo);
  }

  seleccionarNodo(nodo: ExploradorNodo): void {
    this.nodoSeleccionado = this.claveNodo(nodo);
    this.nodoSeleccionadoActual = nodo;
    this.errorZip = '';
  }

  esNodoSeleccionado(nodo: ExploradorNodo): boolean {
    return this.nodoSeleccionado === this.claveNodo(nodo);
  }

  esDocumento(nodo: ExploradorNodo): boolean {
    return nodo.tipo === 'documento';
  }

  esArchivoReal(nodo: ExploradorNodo): boolean {
    return this.esNodoArchivoReal(nodo);
  }

  esContenedorDescargable(nodo: ExploradorNodo): boolean {
    return !this.esArchivoReal(nodo);
  }

  documentoDisponible(nodo: ExploradorNodo): boolean {
    return !!this.obtenerUrlDocumento(nodo);
  }

  puedeVerNodo(nodo: ExploradorNodo): boolean {
    return this.esArchivoReal(nodo) && this.documentoDisponible(nodo);
  }

  puedeDescargarNodo(nodo: ExploradorNodo): boolean {
    if (this.esArchivoReal(nodo)) {
      return this.documentoDisponible(nodo);
    }

    return this.obtenerDocumentosDescargables([nodo]).length > 0;
  }

  get carpetaSeleccionada(): ExploradorNodo | null {
    const nodo = this.nodoSeleccionadoActual;
    if (!nodo || this.esArchivoReal(nodo)) {
      return null;
    }

    return nodo;
  }

  get totalDocumentosCarpetaSeleccionada(): number {
    const nodo = this.carpetaSeleccionada;
    if (!nodo) {
      return 0;
    }

    return this.obtenerDocumentosDescargables([nodo]).length;
  }

  get totalSubcarpetasCarpetaSeleccionada(): number {
    const nodo = this.carpetaSeleccionada;
    if (!nodo) {
      return 0;
    }

    return this.contarPorTipo([nodo], 'subcarpeta');
  }

  get documentosCarpetaSeleccionada(): ExploradorNodo[] {
    const nodo = this.carpetaSeleccionada;
    if (!nodo) {
      return [];
    }

    return this.obtenerDocumentosDescargables([nodo]);
  }

  totalDocumentosNodo(nodo: ExploradorNodo): number {
    if (this.esArchivoReal(nodo)) {
      return 1;
    }

    return this.obtenerDocumentosDescargables([nodo]).length;
  }

  totalSubcarpetasNodo(nodo: ExploradorNodo): number {
    if (this.esArchivoReal(nodo)) {
      return 0;
    }

    return this.contarPorTipo([nodo], 'subcarpeta');
  }

  get documentoVistaPreviaEsImagen(): boolean {
    if (!this.documentoVistaPrevia) {
      return false;
    }

    return this.esExtensionImagen(this.documentoVistaPrevia.nombre || this.documentoVistaPrevia.ruta || '');
  }

  get documentoVistaPreviaEsPdf(): boolean {
    if (!this.documentoVistaPrevia) {
      return false;
    }

    const extension = this.obtenerExtensionDocumento(this.documentoVistaPrevia);
    return extension === 'pdf';
  }

  get documentoVistaPreviaNombre(): string {
    return this.documentoVistaPrevia ? this.obtenerNombreDocumento(this.documentoVistaPrevia) : 'Documento';
  }

  get documentoVistaPreviaSePuedeEmbeber(): boolean {
    return this.documentoVistaPreviaEsImagen || this.documentoVistaPreviaEsPdf;
  }

  async verDocumento(nodo: ExploradorNodo, event?: Event, conservarSeleccion = false): Promise<void> {
    event?.stopPropagation();
    const seleccionPrevia = conservarSeleccion ? this.nodoSeleccionadoActual : null;
    this.seleccionarNodo(nodo);
    this.errorDocumento = '';

    const url = this.obtenerUrlDocumento(nodo);
    if (!url) {
      this.errorDocumento = 'Este documento no tiene una ruta valida para previsualizar.';
      return;
    }

    this.cargandoDocumento = true;

    try {
      this.liberarVistaPreviaTemporal();
      const urlVista = await this.prepararUrlVistaPrevia(nodo, url);

      this.documentoVistaPrevia = nodo;
      this.documentoVistaPreviaUrl = urlVista;
      this.documentoVistaPreviaSegura = this.sanitizer.bypassSecurityTrustResourceUrl(urlVista);
      this.visorDocumentoAbierto = true;

      if (seleccionPrevia) {
        this.seleccionarNodo(seleccionPrevia);
      }
    } catch {
      this.errorDocumento = 'No fue posible preparar la vista previa del documento seleccionado.';

      if (seleccionPrevia) {
        this.seleccionarNodo(seleccionPrevia);
      }
    } finally {
      this.cargandoDocumento = false;
    }
  }

  async descargarDocumento(nodo: ExploradorNodo, event?: Event, conservarSeleccion = false): Promise<void> {
    event?.stopPropagation();
    const seleccionPrevia = conservarSeleccion ? this.nodoSeleccionadoActual : null;
    this.seleccionarNodo(nodo);
    this.errorDocumento = '';

    const url = this.obtenerUrlDocumento(nodo);
    if (!url) {
      this.errorDocumento = 'Este documento no tiene una ruta valida para descargar.';
      return;
    }

    try {
      const blob = await firstValueFrom(this.http.get(url, { responseType: 'blob' }));
      this.descargarBlob(blob, this.obtenerNombreDocumento(nodo));

      if (seleccionPrevia) {
        this.seleccionarNodo(seleccionPrevia);
      }
    } catch {
      this.errorDocumento = 'No fue posible descargar el documento seleccionado.';

      if (seleccionPrevia) {
        this.seleccionarNodo(seleccionPrevia);
      }
    }
  }

  async descargarNodo(nodo: ExploradorNodo, event?: Event): Promise<void> {
    event?.stopPropagation();
    this.seleccionarNodo(nodo);

    if (this.esArchivoReal(nodo)) {
      await this.descargarDocumento(nodo);
      return;
    }

    await this.descargarNodoComoZip(nodo);
  }

  cerrarVisorDocumento(): void {
    this.visorDocumentoAbierto = false;
    this.documentoVistaPrevia = null;
    this.documentoVistaPreviaUrl = null;
    this.documentoVistaPreviaSegura = null;
    this.cargandoDocumento = false;
    this.liberarVistaPreviaTemporal();
  }

  descargarDocumentoVistaPrevia(): void {
    if (!this.documentoVistaPrevia) {
      return;
    }

    void this.descargarDocumento(this.documentoVistaPrevia);
  }

  async descargarEstructuraZip(): Promise<void> {
    const nodo = this.carpetaSeleccionada;
    if (!nodo || this.descargandoZip) {
      return;
    }

    await this.descargarNodoComoZip(nodo);
  }

  async descargarDocumentosDeCarpetaSeleccionada(): Promise<void> {
    const nodo = this.carpetaSeleccionada;
    if (!nodo || this.descargandoZip) {
      return;
    }

    await this.descargarNodoComoZip(nodo, true);
  }

  private async descargarNodoComoZip(nodo: ExploradorNodo, soloDocumentos = false): Promise<void> {
    const nodosRaiz = [nodo];

    this.errorZip = '';
    this.errorDocumento = '';
    this.descargandoZip = true;

    try {
      const zip = new JSZip();
      if (!soloDocumentos) {
        this.registrarDirectoriosZip(zip, nodosRaiz, nodo);
      }

      const documentos = this.obtenerDocumentosDescargables(nodosRaiz);
      let descargados = 0;
      const fallidos: string[] = [];

      for (const documento of documentos) {
        const urls = this.obtenerUrlsDescargaDocumento(documento);
        const rutaZip = this.obtenerRutaZip(documento, false, nodo, soloDocumentos);

        if (!urls.length || !rutaZip) {
          fallidos.push(this.obtenerNombreDocumento(documento));
          continue;
        }

        const blob = await this.descargarBlobDesdeUrls(urls);
        if (!blob) {
          fallidos.push(this.obtenerNombreDocumento(documento));
          continue;
        }

        zip.file(rutaZip, blob);
        descargados += 1;
      }

      if (!descargados) {
        this.errorZip = 'No se encontraron documentos con ruta valida para generar el ZIP.';
        return;
      }

      const contenido = await zip.generateAsync({ type: 'blob' });
      const prefijo = soloDocumentos ? 'documentos' : 'carpeta';
      this.descargarBlob(contenido, `${prefijo}-${this.sanitizarNombreArchivo(this.obtenerNombreDocumento(nodo))}-${this.formatearFechaArchivo(new Date())}.zip`);
      if (fallidos.length) {
        this.errorZip = `ZIP generado con ${descargados} documento(s). No se pudieron incluir ${fallidos.length} archivo(s).`;
      }
    } catch (error) {
      console.error('Error generando ZIP documental', error);
      this.errorZip = 'No fue posible generar la descarga comprimida de la estructura documental.';
    } finally {
      this.descargandoZip = false;
    }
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

  etiquetaTipoNodo(nodo: ExploradorNodo): string {
    if (this.esArchivoReal(nodo)) {
      return 'Documento';
    }

    if (nodo.tipo === 'documento') {
      return 'Carpeta documental';
    }

    return this.etiquetaTipo(nodo.tipo);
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

  formatearTamano(tamanoBytes: number | null | undefined): string {
    if (!tamanoBytes || tamanoBytes <= 0) {
      return 'Tamano no disponible';
    }

    const unidades = ['B', 'KB', 'MB', 'GB'];
    let valor = tamanoBytes;
    let indice = 0;

    while (valor >= 1024 && indice < unidades.length - 1) {
      valor /= 1024;
      indice += 1;
    }

    const decimales = valor >= 10 || indice === 0 ? 0 : 1;
    return `${valor.toFixed(decimales)} ${unidades[indice]}`;
  }

  nombreDocumento(nodo: ExploradorNodo): string {
    return this.obtenerNombreDocumento(nodo);
  }

  private contarPorTipo(nodos: ExploradorNodo[], tipo: ExploradorNodo['tipo']): number {
    return nodos.reduce((total, nodo) => {
      const actual = nodo.tipo === tipo ? 1 : 0;
      return total + actual + this.contarPorTipo(nodo.hijos, tipo);
    }, 0);
  }

  private construirArbolCompleto(
    carpetas: CarpetaMatrizItem[],
    arbol: ExploradorNodo[],
    arbolFisico: ExploradorNodo[]
  ): ExploradorNodo[] {
    const arbolCombinado = this.incorporarNodosFisicos(arbol, arbolFisico);
    const arbolPorClave = new Map<string, ExploradorNodo>();

    arbolCombinado.forEach((nodo) => {
      arbolPorClave.set(this.claveCarpeta(nodo.id, nodo.ruta), nodo);
    });

    const nodosBase: ExploradorNodo[] = carpetas.map((carpeta, index) => {
      const clave = this.claveCarpeta(carpeta.id, carpeta.ruta);
      const nodoExistente = arbolPorClave.get(clave);

      if (nodoExistente) {
        return {
          ...nodoExistente,
          nombre: carpeta.nombre || nodoExistente.nombre,
          ruta: carpeta.ruta || nodoExistente.ruta,
          descripcion: carpeta.descripcion || nodoExistente.descripcion,
          estado: carpeta.estado,
          nivel: 0
        };
      }

      return {
        id: carpeta.id ?? `carpeta-listado-${index}`,
        nombre: carpeta.nombre,
        ruta: carpeta.ruta,
        tipo: 'carpeta' as const,
        descripcion: carpeta.descripcion,
        estado: carpeta.estado,
        nivel: 0,
        hijos: []
      };
    });

    arbolCombinado.forEach((nodo) => {
      const existeEnListado = carpetas.some((carpeta) => this.claveCarpeta(carpeta.id, carpeta.ruta) === this.claveCarpeta(nodo.id, nodo.ruta));
      if (!existeEnListado) {
        nodosBase.push({
          ...nodo,
          descripcion: nodo.descripcion,
          estado: nodo.estado,
          nivel: 0
        });
      }
    });

    return this.recalcularNiveles(nodosBase);
  }

  private claveCarpeta(id: number | string, ruta: string | null | undefined): string {
    const rutaNormalizada = this.normalizarRutaComparacion(ruta);
    return rutaNormalizada || String(id);
  }

  private unirNodos(principales: ExploradorNodo[], adicionales: ExploradorNodo[]): ExploradorNodo[] {
    const nodosPorClave = new Map<string, ExploradorNodo>();

    principales.forEach((nodo) => {
      nodosPorClave.set(this.claveFusionNodo(nodo), nodo);
    });

    adicionales.forEach((nodo) => {
      const clave = this.claveFusionNodo(nodo);
      const existente = nodosPorClave.get(clave);

      if (!existente) {
        nodosPorClave.set(clave, nodo);
        return;
      }

      nodosPorClave.set(clave, this.unirNodo(existente, nodo));
    });

    return Array.from(nodosPorClave.values());
  }

  private incorporarNodosFisicos(principales: ExploradorNodo[], adicionales: ExploradorNodo[]): ExploradorNodo[] {
    const arbolBase = this.clonarNodos(principales);
    const nodosFisicos = this.aplanarNodos(adicionales)
      .sort((a, b) => this.obtenerProfundidadRuta(a.ruta) - this.obtenerProfundidadRuta(b.ruta))
      .map((nodo) => ({
        ...nodo,
        hijos: []
      }));

    nodosFisicos.forEach((nodoFisico) => {
      this.incorporarNodoFisico(arbolBase, nodoFisico);
    });

    return arbolBase;
  }

  private unirNodo(base: ExploradorNodo, adicional: ExploradorNodo): ExploradorNodo {
    return {
      ...base,
      nombre: base.nombre || adicional.nombre,
      ruta: base.ruta || adicional.ruta,
      descripcion: base.descripcion || adicional.descripcion,
      estado: base.estado ?? adicional.estado,
      url: base.url || adicional.url,
      tamanoBytes: base.tamanoBytes ?? adicional.tamanoBytes,
      hijos: this.unirNodos(base.hijos, adicional.hijos)
    };
  }

  private claveFusionNodo(nodo: ExploradorNodo): string {
    const ruta = this.normalizarRutaComparacion(nodo.ruta);
    const claseNodo = this.esNodoArchivoReal(nodo) ? 'archivo' : 'contenedor';
    return `${claseNodo}:${ruta || nodo.id}`;
  }

  private incorporarNodoFisico(arbol: ExploradorNodo[], nodoFisico: ExploradorNodo): void {
    const existente = this.buscarNodoExacto(arbol, nodoFisico);
    if (existente) {
      existente.nombre = existente.nombre || nodoFisico.nombre;
      existente.ruta = existente.ruta || nodoFisico.ruta;
      existente.descripcion = existente.descripcion || nodoFisico.descripcion;
      existente.estado = existente.estado ?? nodoFisico.estado;
      existente.url = existente.url || nodoFisico.url;
      existente.tamanoBytes = existente.tamanoBytes ?? nodoFisico.tamanoBytes;
      return;
    }

    const rutaPadre = this.obtenerRutaPadre(nodoFisico.ruta);
    const padre = rutaPadre ? this.buscarContenedorPorRuta(arbol, rutaPadre) : null;

    if (padre) {
      padre.hijos = this.ordenarNodos([...padre.hijos, { ...nodoFisico }]);
      return;
    }

    const rutaNodo = this.normalizarRutaComparacion(nodoFisico.ruta);
    const esAncestroDeNodoExistente = this.aplanarNodos(arbol).some((nodo) => {
      const rutaExistente = this.normalizarRutaComparacion(nodo.ruta);
      return !!rutaNodo && !!rutaExistente && rutaExistente.startsWith(`${rutaNodo}/`);
    });

    if (esAncestroDeNodoExistente) {
      return;
    }

    arbol.push({ ...nodoFisico });
    const ordenado = this.ordenarNodos(arbol);
    arbol.splice(0, arbol.length, ...ordenado);
  }

  private buscarNodoExacto(nodos: ExploradorNodo[], objetivo: ExploradorNodo): ExploradorNodo | null {
    for (const nodo of nodos) {
      if (this.claveFusionNodo(nodo) === this.claveFusionNodo(objetivo)) {
        return nodo;
      }

      const encontrado = this.buscarNodoExacto(nodo.hijos, objetivo);
      if (encontrado) {
        return encontrado;
      }
    }

    return null;
  }

  private buscarContenedorPorRuta(nodos: ExploradorNodo[], ruta: string): ExploradorNodo | null {
    const rutaNormalizada = this.normalizarRutaComparacion(ruta);
    if (!rutaNormalizada) {
      return null;
    }

    for (const nodo of nodos) {
      const coincideRuta = this.normalizarRutaComparacion(nodo.ruta) === rutaNormalizada;
      if (coincideRuta && !this.esNodoArchivoReal(nodo)) {
        return nodo;
      }

      const encontrado = this.buscarContenedorPorRuta(nodo.hijos, rutaNormalizada);
      if (encontrado) {
        return encontrado;
      }
    }

    return null;
  }

  private obtenerRutaPadre(ruta: string | null | undefined): string {
    const segmentos = this.normalizarRutaComparacion(ruta)
      .split('/')
      .filter(Boolean);

    if (segmentos.length <= 1) {
      return '';
    }

    segmentos.pop();
    return segmentos.join('/');
  }

  private obtenerProfundidadRuta(ruta: string | null | undefined): number {
    return this.normalizarRutaComparacion(ruta)
      .split('/')
      .filter(Boolean).length;
  }

  private ordenarNodos(nodos: ExploradorNodo[]): ExploradorNodo[] {
    return [...nodos].sort((a, b) => {
      const pesoA = this.esNodoArchivoReal(a) ? 1 : 0;
      const pesoB = this.esNodoArchivoReal(b) ? 1 : 0;

      if (pesoA !== pesoB) {
        return pesoA - pesoB;
      }

      return this.formatearTextoArbol(a.nombre).localeCompare(this.formatearTextoArbol(b.nombre), 'es', {
        sensitivity: 'base'
      });
    });
  }

  private clonarNodos(nodos: ExploradorNodo[]): ExploradorNodo[] {
    return nodos.map((nodo) => ({
      ...nodo,
      hijos: this.clonarNodos(nodo.hijos)
    }));
  }

  private aplanarNodos(nodos: ExploradorNodo[]): ExploradorNodo[] {
    const resultado: ExploradorNodo[] = [];

    const recorrer = (lista: ExploradorNodo[]) => {
      lista.forEach((nodo) => {
        resultado.push(nodo);
        if (nodo.hijos.length) {
          recorrer(nodo.hijos);
        }
      });
    };

    recorrer(nodos);
    return resultado;
  }

  private recalcularNiveles(nodos: ExploradorNodo[], nivel = 0): ExploradorNodo[] {
    return nodos.map((nodo) => ({
      ...nodo,
      nivel,
      hijos: this.recalcularNiveles(this.ordenarNodos(nodo.hijos), nivel + 1)
    }));
  }

  private obtenerProfundidadMaxima(nodos: ExploradorNodo[]): number {
    if (!nodos.length) {
      return 0;
    }

    return Math.max(...nodos.map((nodo) => Math.max(nodo.nivel + 1, this.obtenerProfundidadMaxima(nodo.hijos))));
  }

  private inicializarExpansion(nodos: ExploradorNodo[]): void {
    void nodos;
    this.nodosExpandidos = new Set();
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

  private obtenerUrlDocumento(nodo: ExploradorNodo): string | null {
    if (!this.esDocumento(nodo)) {
      return null;
    }

    if (nodo.url) {
      return this.normalizarUrlAbsoluta(nodo.url);
    }

    const ruta = String(nodo.ruta || '').trim();
    if (!ruta) {
      return null;
    }

    return this.construirUrlArchivo(ruta);
  }

  private construirUrlArchivo(ruta: string): string {
    if (ruta.startsWith('http://') || ruta.startsWith('https://') || ruta.startsWith('data:') || ruta.startsWith('blob:')) {
      return ruta;
    }

    const rutaNormalizada = String(ruta || '').replace(/\\/g, '/').trim();

    if (rutaNormalizada.startsWith('/files/') || rutaNormalizada.startsWith('/files-matriz/') || rutaNormalizada.startsWith('/files-documentos/')) {
      return this.servidorArchivosOrigen
        ? `${this.servidorArchivosOrigen}${this.codificarRutaUrl(rutaNormalizada)}`
        : this.codificarRutaUrl(rutaNormalizada);
    }

    if (rutaNormalizada.startsWith('files/') || rutaNormalizada.startsWith('files-matriz/') || rutaNormalizada.startsWith('files-documentos/')) {
      const rutaCodificada = `/${this.codificarRutaUrl(rutaNormalizada).replace(/^\/+/, '')}`;
      return this.servidorArchivosOrigen ? `${this.servidorArchivosOrigen}${rutaCodificada}` : rutaCodificada;
    }

    if (
      rutaNormalizada.includes('/carpeta_matriz_documentos/') ||
      rutaNormalizada.startsWith('carpeta_matriz_documentos/')
    ) {
      const rutaMatriz = rutaNormalizada
        .replace(/^.*carpeta_matriz_documentos\//, '')
        .replace(/^\/?carpeta_matriz_documentos\//, '')
        .replace(/^\/+/, '');

      return `${this.servidorArchivos.replace('/files', '/files-matriz')}/${this.codificarRutaUrl(rutaMatriz).replace(/^\/+/, '')}`;
    }

    const limpia = rutaNormalizada.replace(/^\/+/, '').replace(/^uploads\//, '');
    return `${this.servidorArchivos}/${this.codificarRutaUrl(limpia).replace(/^\/+/, '')}`;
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

  private async prepararUrlVistaPrevia(nodo: ExploradorNodo, url: string): Promise<string> {
    if (!this.documentoSePuedeEmbeber(nodo)) {
      return url;
    }

    const blob = await firstValueFrom(this.http.get(url, { responseType: 'blob' }));
    const temporal = URL.createObjectURL(blob);
    this.documentoVistaPreviaTemporalUrl = temporal;
    return temporal;
  }

  private documentoSePuedeEmbeber(nodo: ExploradorNodo): boolean {
    const extension = this.obtenerExtensionDocumento(nodo);
    return extension === 'pdf' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(extension);
  }

  private liberarVistaPreviaTemporal(): void {
    if (!this.documentoVistaPreviaTemporalUrl) {
      return;
    }

    URL.revokeObjectURL(this.documentoVistaPreviaTemporalUrl);
    this.documentoVistaPreviaTemporalUrl = null;
  }

  private normalizarRutaComparacion(ruta: string | null | undefined): string {
    return String(ruta || '')
      .replace(/\\/g, '/')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/[^/]+\//, '')
      .replace(/^files\//, '')
      .replace(/^files-matriz\//, '')
      .replace(/^uploads\//, '')
      .replace(/^.*carpeta_matriz_documentos\//, '')
      .replace(/^\/+/, '');
  }

  private normalizarUrlAbsoluta(url: string): string {
    if (!url) {
      return '';
    }

    const urlProxy = this.convertirUrlAbsolutaARutaProxy(url);
    if (urlProxy) {
      return urlProxy;
    }

    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }

    if (url.startsWith('/')) {
      return this.servidorArchivosOrigen ? `${this.servidorArchivosOrigen}${url}` : url;
    }

    if (!this.servidorArchivosOrigen) {
      return `/${url.replace(/^\/+/, '')}`;
    }

    return `${this.servidorArchivosOrigen}/${url.replace(/^\/+/, '')}`;
  }

  private obtenerOrigenServidorArchivos(): string {
    const base = String(environment.api.filesBaseUrl || '').trim();
    if (!base.startsWith('http://') && !base.startsWith('https://')) {
      return '';
    }

    try {
      return new URL(base).origin;
    } catch {
      return '';
    }
  }

  private convertirUrlAbsolutaARutaProxy(url: string): string | null {
    const base = String(environment.api.filesBaseUrl || '').trim();
    const usaProxyLocal = !base.startsWith('http://') && !base.startsWith('https://');

    if (!usaProxyLocal) {
      return null;
    }

    try {
      const absoluta = new URL(url);
      const ruta = `${absoluta.pathname}${absoluta.search}${absoluta.hash}`;

      if (
        absoluta.pathname.startsWith('/files/') ||
        absoluta.pathname.startsWith('/files-matriz/') ||
        absoluta.pathname.startsWith('/api/matriz/')
      ) {
        return ruta;
      }
    } catch {
      return null;
    }

    return null;
  }

  private esNodoArchivoReal(nodo: ExploradorNodo): boolean {
    if (nodo.tipo !== 'documento') {
      return false;
    }

    if (nodo.hijos.length > 0) {
      return false;
    }

    if (nodo.url || nodo.tamanoBytes) {
      return true;
    }

    const valor = `${nodo.nombre || ''} ${nodo.ruta || ''}`.toLowerCase();
    return /\.[a-z0-9]{2,8}(?:$|\s)/i.test(valor);
  }

  private esExtensionImagen(valor: string): boolean {
    const extension = valor.toLowerCase();
    return extension.endsWith('.png') || extension.endsWith('.jpg') || extension.endsWith('.jpeg') || extension.endsWith('.webp') || extension.endsWith('.gif') || extension.endsWith('.bmp') || extension.endsWith('.svg');
  }

  private obtenerExtensionDocumento(nodo: ExploradorNodo): string {
    const nombre = this.obtenerNombreDocumento(nodo).toLowerCase();
    const partes = nombre.split('.');
    return partes.length > 1 ? partes[partes.length - 1] : '';
  }

  private obtenerNombreDocumento(nodo: ExploradorNodo): string {
    const nombre = String(nodo.nombre || '').trim();
    if (nombre) {
      return nombre;
    }

    const ruta = String(nodo.ruta || '').replace(/\\/g, '/');
    const partes = ruta.split('/').filter(Boolean);
    return partes[partes.length - 1] || 'documento';
  }

  private obtenerDocumentosDescargables(nodos: ExploradorNodo[]): ExploradorNodo[] {
    const documentos: ExploradorNodo[] = [];
    const vistos = new Set<string>();

    const recorrer = (lista: ExploradorNodo[]) => {
      lista.forEach((nodo) => {
        if (this.esNodoArchivoReal(nodo)) {
          const clave = `${nodo.ruta}|${nodo.url}|${nodo.nombre}`;
          if (!vistos.has(clave)) {
            vistos.add(clave);
            documentos.push(nodo);
          }
        }

        if (nodo.hijos.length) {
          recorrer(nodo.hijos);
        }
      });
    };

    recorrer(nodos);
    return documentos;
  }

  private async descargarBlobDesdeUrls(urls: string[]): Promise<Blob | null> {
    for (const url of urls) {
      try {
        return await firstValueFrom(this.http.get(url, { responseType: 'blob' }));
      } catch (error) {
        console.warn('No se pudo descargar archivo para ZIP', url, error);
      }
    }

    return null;
  }

  private obtenerUrlsDescargaDocumento(nodo: ExploradorNodo): string[] {
    const urls = [
      this.obtenerUrlDocumento(nodo),
      nodo.url ? this.construirUrlArchivo(String(nodo.url)) : null,
      nodo.ruta ? this.construirUrlArchivo(String(nodo.ruta)) : null
    ].filter((url): url is string => !!url);

    const unicas = new Set<string>();
    urls.forEach((url) => {
      unicas.add(url);

      if (this.servidorArchivosOrigen && url.startsWith('/')) {
        unicas.add(`${this.servidorArchivosOrigen}${url}`);
      }
    });

    return Array.from(unicas);
  }

  private registrarDirectoriosZip(zip: JSZip, nodos: ExploradorNodo[], nodoRaiz: ExploradorNodo): void {
    nodos.forEach((nodo) => {
      if (!this.esArchivoReal(nodo)) {
        const ruta = this.obtenerRutaZip(nodo, true, nodoRaiz);
        if (ruta) {
          zip.folder(ruta);
        }
      }

      if (nodo.hijos.length) {
        this.registrarDirectoriosZip(zip, nodo.hijos, nodoRaiz);
      }
    });
  }

  private obtenerRutaZip(
    nodo: ExploradorNodo,
    forzarDirectorio = false,
    nodoRaiz?: ExploradorNodo,
    soloDocumentos = false
  ): string {
    const base = this.normalizarRutaZip(nodo.ruta || nodo.nombre || '');
    const limpiaBase = base
      .replace(/^\/+/, '')
      .split('/')
      .filter(Boolean)
      .map((segmento) => segmento.replace(/[<>:"|?*]/g, '-'))
      .join('/');

    const baseRaiz = nodoRaiz ? this.normalizarRutaZip(nodoRaiz.ruta || nodoRaiz.nombre || '') : '';
    const limpiaRaiz = baseRaiz
      .replace(/^\/+/, '')
      .split('/')
      .filter(Boolean)
      .map((segmento) => segmento.replace(/[<>:"|?*]/g, '-'))
      .join('/');

    let limpia = limpiaBase;
    if (!soloDocumentos && limpiaRaiz && limpia.startsWith(limpiaRaiz)) {
      const nombreRaiz = limpiaRaiz.split('/').filter(Boolean).pop() || this.sanitizarNombreArchivo(this.obtenerNombreDocumento(nodoRaiz as ExploradorNodo));
      const relativa = limpia.slice(limpiaRaiz.length).replace(/^\//, '');
      limpia = [nombreRaiz, relativa].filter(Boolean).join('/');
    } else if (soloDocumentos && limpiaRaiz && limpia.startsWith(limpiaRaiz)) {
      limpia = limpia.slice(limpiaRaiz.length).replace(/^\//, '');
    }

    if (soloDocumentos) {
      const nombre = this.sanitizarNombreArchivo(this.obtenerNombreDocumento(nodo));
      return nombre || limpia;
    }

    if (!limpia) {
      limpia = this.sanitizarNombreArchivo(this.obtenerNombreDocumento(nodo));
    }

    if (!limpia) {
      return '';
    }

    if (forzarDirectorio) {
      return limpia.endsWith('/') ? limpia : `${limpia}/`;
    }

    return limpia;
  }

  private normalizarRutaZip(valor: string): string {
    return String(valor || '')
      .replace(/\\/g, '/')
      .trim()
      .replace(/^.*carpeta_matriz_documentos\//i, '')
      .replace(/^\/+/, '');
  }

  private sanitizarNombreArchivo(valor: string): string {
    return String(valor || '')
      .trim()
      .replace(/[<>:"/\\|?*]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
  }

  private descargarBlob(blob: Blob, nombreArchivo: string): void {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.rel = 'noopener';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
