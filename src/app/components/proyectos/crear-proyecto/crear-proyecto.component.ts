import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ApiArea, ApiSubarea, AreasSubareasService } from '../../../services/areas-subareas.service';
import { CrearProyectoPayload, ProyectoDetalleResponse, ProyectosService } from '../../../services/proyectos.service';

@Component({
  selector: 'app-crear-proyecto',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './crear-proyecto.component.html',
  styleUrls: ['./crear-proyecto.component.css']
})
export class CrearProyectoComponent implements OnInit {
  readonly form;
  areas: ApiArea[] = [];
  subareas: ApiSubarea[] = [];
  subareasFiltradas: ApiSubarea[] = [];

  cargandoCatalogos = false;
  cargandoProyecto = false;
  guardando = false;
  errorCatalogos = '';
  errorGuardado = '';
  exitoGuardado = '';
  editando = false;
  proyectoId: number | null = null;

  readonly nivelesTrl = Array.from({ length: 9 }, (_, index) => index + 1);

  constructor(
    private fb: FormBuilder,
    private areasSubareasService: AreasSubareasService,
    private proyectosService: ProyectosService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.form = this.fb.group({
      unidad: ['', [Validators.required, Validators.maxLength(50)]],
      numero_matricula: ['', [Validators.required, Validators.maxLength(100)]],
      titulo: ['', [Validators.required]],
      titulo_corto: ['', [Validators.required, Validators.maxLength(150)]],
      investigador_principal: ['', [Validators.required, Validators.maxLength(150)]],
      fecha_inicio: [''],
      objetivo_general: [''],
      id_area: [''],
      id_subarea: [''],
      enfoque_investigativo: [''],
      responsable_seguimiento: ['', [Validators.maxLength(150)]],
      proyeto_matriculado: [false],
      proyecto_fase_formulacion: [false],
      otras_iniciativas: [false],
      trl: [''],
      tipo_proyecto: ['', [Validators.maxLength(200)]],
      resumen: [''],
      tiempo_ejecucion_meses: [''],
      identificacion_necesidad: [''],
      identificacion_usuario_final: [''],
      otro: [''],
      unidad_usuario_final: ['', [Validators.maxLength(150)]]
    });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam ? Number(idParam) : NaN;
    if (!Number.isNaN(id) && id > 0) {
      this.editando = true;
      this.proyectoId = id;
    }

    this.cargarCatalogos();
    this.form.get('id_area')?.valueChanges.subscribe((value) => {
      this.filtrarSubareas(value);
    });

    if (this.editando && this.proyectoId) {
      this.cargarProyecto(this.proyectoId);
    }
  }

  get progresoFormulario(): number {
    const camposClave = [
      'unidad',
      'numero_matricula',
      'titulo',
      'titulo_corto',
      'investigador_principal',
      'id_area',
      'tipo_proyecto'
    ];

    const completos = camposClave.filter((campo) => !!String(this.form.get(campo)?.value ?? '').trim()).length;
    return Math.round((completos / camposClave.length) * 100);
  }

  cargarCatalogos(): void {
    this.cargandoCatalogos = true;
    this.errorCatalogos = '';

    this.areasSubareasService.getAreas().subscribe({
      next: (areas) => {
        this.areas = areas;
        this.areasSubareasService.getSubareas().subscribe({
          next: (subareas) => {
            this.subareas = subareas;
            this.filtrarSubareas(this.form.get('id_area')?.value);
            this.cargandoCatalogos = false;
          },
          error: (error: HttpErrorResponse) => {
            this.cargandoCatalogos = false;
            this.errorCatalogos = this.obtenerMensajeError(error, 'No se pudieron cargar las subareas.');
          }
        });
      },
      error: (error: HttpErrorResponse) => {
        this.cargandoCatalogos = false;
        this.errorCatalogos = this.obtenerMensajeError(error, 'No se pudieron cargar las areas.');
      }
    });
  }

  guardarProyecto(): void {
    this.errorGuardado = '';
    this.exitoGuardado = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.construirPayload();

    this.guardando = true;

    const peticion = this.editando && this.proyectoId
      ? this.proyectosService.actualizarProyecto(this.proyectoId, payload)
      : this.proyectosService.crearProyecto(payload);

    peticion.subscribe({
      next: () => {
        this.guardando = false;
        this.exitoGuardado = this.editando
          ? 'Proyecto actualizado correctamente.'
          : 'Proyecto registrado correctamente.';

        if (this.editando) {
          return;
        }

        this.reiniciarFormulario();
      },
      error: (error: HttpErrorResponse) => {
        this.guardando = false;
        this.errorGuardado = this.obtenerMensajeError(
          error,
          this.editando ? 'No se pudo actualizar el proyecto.' : 'No se pudo registrar el proyecto.'
        );
      }
    });
  }

  volverAlListado(): void {
    this.router.navigate(['/proyectos/listado']);
  }

  campoInvalido(nombre: string): boolean {
    const control = this.form.get(nombre);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  private filtrarSubareas(areaId: unknown): void {
    const areaSeleccionada = Number(areaId);

    if (!areaSeleccionada) {
      this.subareasFiltradas = [];
      this.form.get('id_subarea')?.setValue('', { emitEvent: false });
      return;
    }

    this.subareasFiltradas = this.subareas.filter((subarea) => Number(subarea.area_id) === areaSeleccionada);

    const subareaActual = Number(this.form.get('id_subarea')?.value);
    if (subareaActual && !this.subareasFiltradas.some((subarea) => subarea.id === subareaActual)) {
      this.form.get('id_subarea')?.setValue('', { emitEvent: false });
    }
  }

  private cargarProyecto(proyectoId: number): void {
    this.cargandoProyecto = true;
    this.errorGuardado = '';
    this.exitoGuardado = '';

    this.proyectosService.obtenerProyecto(proyectoId).subscribe({
      next: (proyecto) => {
        this.cargandoProyecto = false;
        this.asignarProyectoAlFormulario(proyecto);
      },
      error: (error: HttpErrorResponse) => {
        this.cargandoProyecto = false;
        this.errorGuardado = this.obtenerMensajeError(error, 'No se pudo cargar el proyecto para editar.');
      }
    });
  }

  private asignarProyectoAlFormulario(proyecto: ProyectoDetalleResponse): void {
    this.form.patchValue({
      unidad: proyecto.unidad || '',
      numero_matricula: proyecto.numero_matricula || '',
      titulo: proyecto.titulo || '',
      titulo_corto: proyecto.titulo_corto || '',
      investigador_principal: proyecto.investigador_principal || '',
      fecha_inicio: proyecto.fecha_inicio ? String(proyecto.fecha_inicio).slice(0, 10) : '',
      objetivo_general: proyecto.objetivo_general || '',
      id_area: proyecto.id_area !== null && proyecto.id_area !== undefined ? String(proyecto.id_area) : '',
      id_subarea: proyecto.id_subarea !== null && proyecto.id_subarea !== undefined ? String(proyecto.id_subarea) : '',
      enfoque_investigativo: proyecto.enfoque_investigativo || '',
      responsable_seguimiento: proyecto.responsable_seguimiento || '',
      proyeto_matriculado: !!proyecto.proyeto_matriculado,
      proyecto_fase_formulacion: !!proyecto.proyecto_fase_formulacion,
      otras_iniciativas: !!proyecto.otras_iniciativas,
      trl: proyecto.trl !== null && proyecto.trl !== undefined ? String(proyecto.trl) : '',
      tipo_proyecto: proyecto.tipo_proyecto || '',
      resumen: proyecto.resumen || '',
      tiempo_ejecucion_meses: proyecto.tiempo_ejecucion_meses !== null && proyecto.tiempo_ejecucion_meses !== undefined
        ? String(proyecto.tiempo_ejecucion_meses)
        : '',
      identificacion_necesidad: proyecto.identificacion_necesidad || '',
      identificacion_usuario_final: proyecto.identificacion_usuario_final || '',
      otro: proyecto.otro || '',
      unidad_usuario_final: proyecto.unidad_usuario_final || ''
    });

    this.filtrarSubareas(proyecto.id_area);
  }

  private construirPayload(): CrearProyectoPayload {
    const raw = this.form.getRawValue();
    return {
      unidad: String(raw.unidad || '').trim(),
      numero_matricula: String(raw.numero_matricula || '').trim(),
      titulo: String(raw.titulo || '').trim(),
      titulo_corto: String(raw.titulo_corto || '').trim(),
      investigador_principal: String(raw.investigador_principal || '').trim(),
      fecha_inicio: raw.fecha_inicio ? String(raw.fecha_inicio) : null,
      objetivo_general: String(raw.objetivo_general || '').trim(),
      id_area: raw.id_area ? Number(raw.id_area) : null,
      id_subarea: raw.id_subarea ? Number(raw.id_subarea) : null,
      enfoque_investigativo: String(raw.enfoque_investigativo || '').trim(),
      responsable_seguimiento: String(raw.responsable_seguimiento || '').trim(),
      proyeto_matriculado: !!raw.proyeto_matriculado,
      proyecto_fase_formulacion: !!raw.proyecto_fase_formulacion,
      otras_iniciativas: !!raw.otras_iniciativas,
      trl: raw.trl ? Number(raw.trl) : null,
      tipo_proyecto: String(raw.tipo_proyecto || '').trim(),
      resumen: String(raw.resumen || '').trim(),
      tiempo_ejecucion_meses: raw.tiempo_ejecucion_meses !== '' && raw.tiempo_ejecucion_meses !== null
        ? Number(raw.tiempo_ejecucion_meses)
        : null,
      identificacion_necesidad: String(raw.identificacion_necesidad || '').trim(),
      identificacion_usuario_final: String(raw.identificacion_usuario_final || '').trim(),
      otro: String(raw.otro || '').trim(),
      unidad_usuario_final: String(raw.unidad_usuario_final || '').trim()
    };
  }

  private reiniciarFormulario(): void {
    this.form.reset({
      unidad: '',
      numero_matricula: '',
      titulo: '',
      titulo_corto: '',
      investigador_principal: '',
      fecha_inicio: '',
      objetivo_general: '',
      id_area: '',
      id_subarea: '',
      enfoque_investigativo: '',
      responsable_seguimiento: '',
      proyeto_matriculado: false,
      proyecto_fase_formulacion: false,
      otras_iniciativas: false,
      trl: '',
      tipo_proyecto: '',
      resumen: '',
      tiempo_ejecucion_meses: '',
      identificacion_necesidad: '',
      identificacion_usuario_final: '',
      otro: '',
      unidad_usuario_final: ''
    });
    this.subareasFiltradas = [];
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
