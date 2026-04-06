import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { forkJoin, Observable } from 'rxjs';

import {
  ProyectosService,
  TrlRegistroItem,
  TrlRegistroPayload
} from '../../../services/proyectos.service';

interface TrlChecklistRow {
  id: number | null;
  trl: number;
  numero_orden: number;
  pregunta_trl: string;
  cumple_trl: boolean;
  estado_docuemento_entrega: string;
  observaciones: string;
  documento_evidencia: string | null;
  archivoLocal: File | null;
  enArrastre: boolean;
  dirty: boolean;
  guardando: boolean;
}

@Component({
  selector: 'app-tabla-trl-proyecto',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './tabla-trl-proyecto.component.html',
  styleUrls: ['./tabla-trl-proyecto.component.css']
})
export class TablaTrlProyectoComponent implements OnInit, OnDestroy {
  proyectoId: number | null = null;
  tituloProyecto = '';

  cargando = false;
  guardando = false;
  error = '';
  exito = '';

  filtroPregunta: string | null = null;
  registros: TrlRegistroItem[] = [];
  filasChecklist: TrlChecklistRow[] = [];
  readonly estadosDocumento = ['Pendiente', 'Cargado', 'Aprobado', 'Rechazado'];

  modalPreviewVisible = false;
  modalPreviewTitulo = '';
  modalPreviewUrl = '';
  modalPreviewResourceUrl: SafeResourceUrl | null = null;
  modalPreviewEsImagen = false;
  modalPreviewEsPdf = false;

  private previewObjectUrl: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private proyectosService: ProyectosService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id || Number.isNaN(id)) {
      this.error = 'No se pudo identificar el proyecto.';
      return;
    }

    this.proyectoId = id;
    this.filasChecklist = this.construirPreguntasBase();
    this.cargarProyecto();
    this.cargarRegistros();
  }

  ngOnDestroy(): void {
    this.limpiarPreviewTemporal();
  }

  volverAlListado(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  seleccionarEvidencia(event: Event, fila: TrlChecklistRow): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0] ?? null;
    fila.archivoLocal = file;
    fila.dirty = true;
    input.value = '';
    fila.enArrastre = false;
  }

  onDragOverDocumento(event: DragEvent, fila: TrlChecklistRow): void {
    event.preventDefault();
    fila.enArrastre = true;
  }

  onDragLeaveDocumento(event: DragEvent, fila: TrlChecklistRow): void {
    event.preventDefault();
    fila.enArrastre = false;
  }

  onDropDocumento(event: DragEvent, fila: TrlChecklistRow): void {
    event.preventDefault();
    fila.enArrastre = false;

    const file = event.dataTransfer?.files?.[0] ?? null;
    if (!file) {
      return;
    }

    fila.archivoLocal = file;
    fila.dirty = true;
  }

  quitarEvidencia(fila: TrlChecklistRow): void {
    fila.archivoLocal = null;
    fila.dirty = true;
  }

  abrirPreviewDocumento(fila: TrlChecklistRow): void {
    this.limpiarPreviewTemporal();

    const archivoLocal = fila.archivoLocal;
    const evidenciaRemota = fila.documento_evidencia;

    if (archivoLocal) {
      this.previewObjectUrl = URL.createObjectURL(archivoLocal);
      this.modalPreviewUrl = this.previewObjectUrl;
      this.modalPreviewResourceUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewObjectUrl);
      this.modalPreviewTitulo = archivoLocal.name;
      this.modalPreviewEsImagen = archivoLocal.type.startsWith('image/');
      this.modalPreviewEsPdf = archivoLocal.type === 'application/pdf';
      this.modalPreviewVisible = true;
      return;
    }

    if (!evidenciaRemota) {
      return;
    }

    const ruta = evidenciaRemota.trim();
    if (!ruta) {
      return;
    }

    const extension = ruta.split('?')[0].split('.').pop()?.toLowerCase() || '';
    this.modalPreviewUrl = ruta;
    this.modalPreviewResourceUrl = this.sanitizer.bypassSecurityTrustResourceUrl(ruta);
    this.modalPreviewTitulo = this.obtenerNombreDocumento(ruta);
    this.modalPreviewEsImagen = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg'].includes(extension);
    this.modalPreviewEsPdf = extension === 'pdf';
    this.modalPreviewVisible = true;
  }

  cerrarPreviewDocumento(): void {
    this.modalPreviewVisible = false;
    this.modalPreviewUrl = '';
    this.modalPreviewResourceUrl = null;
    this.modalPreviewTitulo = '';
    this.modalPreviewEsImagen = false;
    this.modalPreviewEsPdf = false;
    this.limpiarPreviewTemporal();
  }

  tieneDocumento(fila: TrlChecklistRow): boolean {
    return !!fila.archivoLocal || !!fila.documento_evidencia;
  }

  onFilaChange(fila: TrlChecklistRow): void {
    fila.dirty = true;
  }

  guardarFila(fila: TrlChecklistRow): void {
    if (!this.proyectoId) {
      return;
    }

    this.error = '';
    this.exito = '';

    if (!fila.pregunta_trl.trim()) {
      this.error = 'La pregunta TRL es obligatoria.';
      return;
    }

    if (fila.trl < 1 || fila.trl > 9) {
      this.error = 'El valor TRL debe estar entre 1 y 9.';
      return;
    }

    const payload = this.aPayload(fila);
    fila.guardando = true;

    const req = fila.id
      ? this.proyectosService.actualizarRegistroTrl(this.proyectoId, fila.id, payload)
      : this.proyectosService.crearRegistroTrl(this.proyectoId, payload);

    req.subscribe({
      next: () => {
        fila.guardando = false;
        fila.dirty = false;
        fila.archivoLocal = null;
        this.exito = 'Fila guardada correctamente.';
        this.cargarRegistros();
      },
      error: (error: HttpErrorResponse) => {
        fila.guardando = false;
        this.error = this.obtenerMensajeError(error, 'No se pudo guardar el registro TRL.');
      }
    });
  }

  guardarSeleccionados(): void {
    if (!this.proyectoId) {
      return;
    }

    this.error = '';
    this.exito = '';

    const pendientes = this.filasFiltradas.filter((fila) => fila.dirty);
    if (!pendientes.length) {
      this.exito = 'No hay cambios pendientes en la lista de chequeo.';
      return;
    }

    const requests: Observable<any>[] = pendientes.map((fila) => {
      fila.guardando = true;
      const payload = this.aPayload(fila);
      return fila.id
        ? this.proyectosService.actualizarRegistroTrl(this.proyectoId as number, fila.id, payload)
        : this.proyectosService.crearRegistroTrl(this.proyectoId as number, payload);
    });

    this.guardando = true;
    forkJoin(requests).subscribe({
      next: () => {
        this.guardando = false;
        this.exito = 'Lista de chequeo TRL guardada correctamente.';
        this.cargarRegistros();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando = false;
        this.filasChecklist.forEach((f) => {
          f.guardando = false;
        });
        this.error = this.obtenerMensajeError(error, 'No se pudo guardar toda la lista de chequeo.');
      }
    });
  }

  get filasFiltradas(): TrlChecklistRow[] {
    const base = [...this.filasChecklist].sort((a, b) => {
      const cmpTrl = Number(a.trl) - Number(b.trl);
      if (cmpTrl !== 0) {
        return cmpTrl;
      }
      return Number(a.numero_orden || 0) - Number(b.numero_orden || 0);
    });

    if (!this.filtroPregunta) {
      return base;
    }

    return base.filter((item) => this.obtenerClavePregunta(item) === this.filtroPregunta);
  }

  get opcionesPreguntas(): Array<{ value: string; label: string }> {
    return [...this.filasChecklist]
      .sort((a, b) => {
        const cmpTrl = Number(a.trl) - Number(b.trl);
        if (cmpTrl !== 0) {
          return cmpTrl;
        }
        return Number(a.numero_orden || 0) - Number(b.numero_orden || 0);
      })
      .map((fila) => ({
        value: this.obtenerClavePregunta(fila),
        label: `TRL ${fila.trl}.${fila.numero_orden} - ${fila.pregunta_trl}`
      }));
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

  private cargarRegistros(): void {
    if (!this.proyectoId) {
      return;
    }

    this.cargando = true;

    this.proyectosService.listarTablaTrl(this.proyectoId).subscribe({
      next: (registros) => {
        this.cargando = false;
        this.registros = registros || [];
        this.aplicarRegistrosEnChecklist();
      },
      error: (error: HttpErrorResponse) => {
        this.cargando = false;
        this.error = this.obtenerMensajeError(error, 'No se pudieron cargar los registros TRL.');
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

  private aplicarRegistrosEnChecklist(): void {
    const mapa = new Map<string, TrlRegistroItem>();
    this.registros.forEach((registro) => {
      mapa.set(`${registro.trl}-${registro.numero_orden || 0}`, registro);
    });

    this.filasChecklist.forEach((fila) => {
      const registro = mapa.get(`${fila.trl}-${fila.numero_orden}`);
      if (!registro) {
        fila.id = null;
        fila.cumple_trl = false;
        fila.documento_evidencia = null;
        fila.observaciones = '';
        fila.estado_docuemento_entrega = 'Pendiente';
        fila.archivoLocal = null;
        fila.enArrastre = false;
        fila.dirty = false;
        fila.guardando = false;
        return;
      }

      fila.id = registro.id;
      fila.cumple_trl = !!registro.cumple_trl;
      fila.documento_evidencia = registro.documento_evidencia;
      fila.observaciones = registro.observaciones || '';
      fila.estado_docuemento_entrega = registro.estado_docuemento_entrega || 'Pendiente';
      fila.archivoLocal = null;
      fila.enArrastre = false;
      fila.dirty = false;
      fila.guardando = false;
    });
  }

  private aPayload(fila: TrlChecklistRow): TrlRegistroPayload {
    return {
      trl: fila.trl,
      numero_orden: fila.numero_orden,
      pregunta_trl: fila.pregunta_trl,
      cumple_trl: !!fila.cumple_trl,
      observaciones: fila.observaciones,
      estado_docuemento_entrega: fila.estado_docuemento_entrega,
      documento_evidencia: fila.archivoLocal
    };
  }

  private obtenerClavePregunta(fila: TrlChecklistRow): string {
    return `${fila.trl}-${fila.numero_orden}`;
  }

  private obtenerNombreDocumento(path: string): string {
    const limpio = path.split('?')[0];
    const partes = limpio.split('/').filter(Boolean);
    return partes[partes.length - 1] || 'Documento';
  }

  private limpiarPreviewTemporal(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
  }

  private construirPreguntasBase(): TrlChecklistRow[] {
    const preguntasPorTrl: Record<number, string[]> = {
      1: [
        'Se conoce cual es el marco y ambiente del proyecto?',
        'Se identifican elementos generales para el desarrollo?',
        'Existe justificacion del problema?',
        'Se tienen bases teoricas y modelos iniciales?',
        'Se conocen observaciones cientificas iniciales?',
        'Se plantean hipotesis preliminares?'
      ],
      2: [
        'Se valida teoricamente la solucion propuesta?',
        'Se define formulacion del proyecto?',
        'Se identifican variables criticas?',
        'Se tienen requisitos preliminares?',
        'Se evaluan soluciones similares?',
        'Se documentan supuestos de trabajo?'
      ],
      3: [
        'Se construyen pruebas de concepto?',
        'Se demuestra viabilidad de componentes?',
        'Se trazan riesgos iniciales?',
        'Se validan supuestos tecnicos?',
        'Se identifican necesidades de recursos?',
        'Se define arquitectura preliminar?'
      ],
      4: [
        'Se integra prototipo en entorno controlado?',
        'Se obtienen resultados de laboratorio?',
        'Se verifican interfaces criticas?',
        'Se documenta funcionalidad del prototipo?',
        'Se mitigan riesgos tecnicos?',
        'Se definen criterios de aceptacion?'
      ],
      5: [
        'Se valida prototipo en entorno relevante?',
        'Se ejecutan pruebas con usuarios representativos?',
        'Se cuantifica desempeno de la solucion?',
        'Se documentan ajustes tecnicos?',
        'Se evidencia confiabilidad y seguridad?',
        'Se actualiza hoja de ruta?'
      ],
      6: [
        'Se demuestra el sistema en entorno operacional simulado?',
        'Se valida interoperabilidad externa?',
        'Se evidencia desempeno sostenido?',
        'Se verifica cumplimiento de requisitos?',
        'Se tienen manuales tecnicos preliminares?',
        'Se registran lecciones aprendidas?'
      ],
      7: [
        'El prototipo opera en entorno real?',
        'Se verifica estabilidad en uso real?',
        'Se evidencia seguridad y confiabilidad?',
        'Se hacen pruebas de aceptacion?',
        'Se documentan cambios de diseno?',
        'Se valida plan de despliegue?'
      ],
      8: [
        'El sistema esta completado y calificado?',
        'Existe documentacion tecnica final?',
        'Se tienen pruebas finales satisfactorias?',
        'Hay procedimientos de mantenimiento?',
        'Se capacita al usuario final?',
        'Se cumple normatividad aplicable?'
      ],
      9: [
        'El sistema opera en condiciones reales?',
        'Se demuestran resultados sostenidos?',
        'Se monitorean indicadores en produccion?',
        'Existe mejora continua?',
        'Se gestionan incidentes y cambios?',
        'Se confirma adopcion del usuario final?'
      ]
    };

    const rows: TrlChecklistRow[] = [];
    for (let trl = 1; trl <= 9; trl += 1) {
      const preguntas = preguntasPorTrl[trl] || [];
      preguntas.forEach((pregunta, index) => {
        rows.push({
          id: null,
          trl,
          numero_orden: index + 1,
          pregunta_trl: pregunta,
          cumple_trl: false,
          estado_docuemento_entrega: 'Pendiente',
          observaciones: '',
          documento_evidencia: null,
          archivoLocal: null,
          enArrastre: false,
          dirty: false,
          guardando: false
        });
      });
    }

    return rows;
  }
}
