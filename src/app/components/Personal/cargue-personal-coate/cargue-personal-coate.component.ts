import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';

import { PermisoService } from '../../../services/permiso.service';
import {
  CursoCombate,
  FotoPersonalCarrusel,
  Grado,
  HijoPayload,
  MedallaPayload,
  PersonalNovedadPayload,
  PersonalNovedadDetalle,
  PersonalNovedadResumen,
  PersonalNovedadesService,
  Unidad
} from '../../../services/personal-novedades.service';

type ModalTipo =
  | 'grado'
  | 'unidad'
  | 'curso'
  | 'hijo'
  | 'medalla'
  | 'fotos'
  | 'registros'
  | 'detalle-registro'
  | 'editar-registro'
  | 'visor-foto'
  | null;

interface FotoSeleccionada {
  archivo: File;
  previewUrl: string;
}

@Component({
  selector: 'app-cargue-personal-coate',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './cargue-personal-coate.component.html',
  styleUrls: ['./cargue-personal-coate.component.css']
})
export class CarguePersonalCoateComponent implements OnInit {
  private readonly rutaPersonal = '/personal/cargue';
  private readonly fb = inject(FormBuilder);

  modalActivo: ModalTipo = null;
  guardando = false;
  cargandoCatalogos = false;
  cargandoRegistros = false;
  mensaje = '';
  errorCatalogos = '';
  errorGuardado = '';
  errorModal = '';
  cursoSeleccionActual = '';

  grados: Grado[] = [];
  unidades: Unidad[] = [];
  cursosCatalogo: CursoCombate[] = [];
  registrosPersonal: PersonalNovedadResumen[] = [];
  fotosRegistros: FotoPersonalCarrusel[] = [];
  registroDetalle: PersonalNovedadResumen | null = null;
  detalleRegistroCompleto: PersonalNovedadDetalle | null = null;
  registroEditando: PersonalNovedadResumen | null = null;
  cargandoDetalleRegistro = false;
  fotoActiva: { url: string; nombre: string } | null = null;
  arrastrandoFotos = false;

  cursosSeleccionados: CursoCombate[] = [];
  hijosRegistrados: HijoPayload[] = [];
  medallasRegistradas: MedallaPayload[] = [];
  fotosSeleccionadas: FotoSeleccionada[] = [];

  readonly nivelesUnidad = ['EJC', 'DIV', 'BR', 'BAT', 'CIA', 'OTRA'];
  readonly relacionMandoOpciones = ['TITULAR', 'AGREGADO', 'COMISION', 'VACACIONES', 'LICENCIA', 'INCAPACIDAD', 'OTRO'];
  readonly sexoOpciones = ['MASCULINO', 'FEMENINO', 'OTRO'];
  readonly rhOpciones = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
  readonly estadoCivilOpciones = ['SOLTERO(A)', 'CASADO(A)', 'UNION LIBRE', 'DIVORCIADO(A)', 'VIUDO(A)'];
  readonly escolaridadOpciones = ['PRIMARIA', 'BACHILLERATO', 'TECNICO', 'TECNOLOGO', 'PROFESIONAL', 'ESPECIALIZACION', 'MAESTRIA', 'DOCTORADO'];
  readonly actitudOpciones = ['APTO', 'NO APTO', 'APTO CON RESTRICCION', 'EN VALORACION'];

  form = this.fb.group({
    id_grado: ['', Validators.required],
    apellidos_nombres: ['', Validators.required],
    cc: ['', Validators.required],
    relacion_mando: [''],
    ciclo: [''],
    actividad: [''],
    ubicacion: [''],
    cargo_especialidad: [''],
    sexo: [''],
    telefono: [''],
    rh: [''],
    contacto_emergencia: [''],
    telefono_emergencia: [''],
    parentesco: [''],
    fecha_inicio_novedad: [''],
    fecha_termino_novedad: [''],
    estado_civil: [''],
    escolaridad: [''],
    correo_personal: [''],
    correo_institucional: [''],
    actitud_psicofisica: [''],
    porcentaje_discapacidad: [0],
    usuario_ingreso: [''],
    nivel_unidad: [''],
    unidad_usuario: ['']
  });

  gradoForm = this.fb.group({
    nombre: ['', Validators.required],
    abreviatura: [''],
    nivel: [0, Validators.required]
  });

  unidadForm = this.fb.group({
    sigla: ['', Validators.required],
    nombre: ['', Validators.required],
    nivel: ['OTRA', Validators.required]
  });

  cursoForm = this.fb.group({
    nombre: ['', Validators.required],
    descripcion: ['']
  });

  hijoForm = this.fb.group({
    nombre_completo: ['', Validators.required],
    fecha_nacimiento: ['', Validators.required],
    grado_estudio: [''],
    edad: [0]
  });

  medallaForm = this.fb.group({
    nombre: ['', Validators.required],
    fecha_adquisicion: [''],
    descripcion: ['']
  });

  editForm = this.fb.group({
    apellidos_nombres: ['', Validators.required],
    cc: [''],
    relacion_mando: [''],
    ciclo: [''],
    actividad: [''],
    ubicacion: [''],
    cargo_especialidad: [''],
    sexo: [''],
    telefono: [''],
    rh: [''],
    estado_civil: [''],
    escolaridad: [''],
    correo_personal: [''],
    correo_institucional: [''],
    fecha_inicio_novedad: [''],
    fecha_termino_novedad: [''],
    unidad_usuario: [''],
    nivel_unidad: ['']
  });

  constructor(
    private permisoService: PermisoService,
    private personalNovedadesService: PersonalNovedadesService
  ) {}

  ngOnInit(): void {
    this.permisoService.cargar();
    this.cargarCatalogos();
    this.form.patchValue({
      usuario_ingreso: localStorage.getItem('usuario') || '',
      nivel_unidad: 'OTRA',
      porcentaje_discapacidad: 0
    });
  }

  get puedeCrearPersonal(): boolean {
    return this.permisoService.puedeCrear(this.rutaPersonal);
  }

  get puedeVerRegistrosPersonal(): boolean {
    return this.permisoService.puedeVer(this.rutaPersonal);
  }

  get totalFotos(): number {
    return this.fotosSeleccionadas.length;
  }

  get totalHijos(): number {
    return this.hijosRegistrados.length;
  }

  get totalMedallas(): number {
    return this.medallasRegistradas.length;
  }

  get cursosDisponibles(): CursoCombate[] {
    return this.cursosCatalogo.filter(
      (curso) => !this.cursosSeleccionados.some((seleccionado) => seleccionado.id === curso.id)
    );
  }

  get fotosDetalleRegistro(): FotoPersonalCarrusel[] {
    if (!this.registroDetalle) {
      return [];
    }

    return this.fotosRegistros.filter(
      (foto) => foto.id_personal_novedad === this.registroDetalle?.id && !!foto.foto
    );
  }

  get hijosDetalleRegistro(): HijoPayload[] {
    return this.detalleRegistroCompleto?.hijos ?? [];
  }

  get cursosDetalleRegistro() {
    return this.detalleRegistroCompleto?.cursos ?? [];
  }

  get medallasDetalleRegistro(): MedallaPayload[] {
    return this.detalleRegistroCompleto?.medallas ?? [];
  }

  get totalHijosDetalle(): number {
    const totalResumen = this.detalleVista?.total_hijos ?? this.registroDetalle?.total_hijos ?? 0;
    return Math.max(totalResumen, this.hijosDetalleRegistro.length);
  }

  get totalCursosDetalle(): number {
    const totalResumen = this.detalleVista?.total_cursos ?? this.registroDetalle?.total_cursos ?? 0;
    return Math.max(totalResumen, this.cursosDetalleRegistro.length);
  }

  get totalFotosDetalle(): number {
    const totalResumen = this.detalleVista?.total_fotos ?? this.registroDetalle?.total_fotos ?? 0;
    return Math.max(totalResumen, this.fotosDetalleRegistro.length);
  }

  get totalMedallasDetalle(): number {
    return this.medallasDetalleRegistro.length;
  }

  get detalleVista(): PersonalNovedadDetalle | PersonalNovedadResumen | null {
    return this.detalleRegistroCompleto ?? this.registroDetalle;
  }

  get detalleRegistroExtendidoDisponible(): boolean {
    return !!this.detalleRegistroCompleto;
  }

  abrirModal(tipo: Exclude<ModalTipo, null | 'registros' | 'detalle-registro' | 'visor-foto'>): void {
    this.modalActivo = tipo;
    this.errorModal = '';

    if (tipo === 'grado') {
      this.gradoForm.reset({ nombre: '', abreviatura: '', nivel: 0 });
    }

    if (tipo === 'unidad') {
      this.unidadForm.reset({ sigla: '', nombre: '', nivel: 'OTRA' });
    }

    if (tipo === 'curso') {
      this.cursoForm.reset({ nombre: '', descripcion: '' });
    }

    if (tipo === 'hijo') {
      this.hijoForm.reset({ nombre_completo: '', fecha_nacimiento: '', grado_estudio: '', edad: 0 });
    }

    if (tipo === 'medalla') {
      this.medallaForm.reset({ nombre: '', fecha_adquisicion: '', descripcion: '' });
    }
  }

  abrirRegistros(): void {
    if (!this.puedeVerRegistrosPersonal) {
      this.mensaje = 'No tiene permiso para ver registros en este módulo.';
      return;
    }

    this.modalActivo = 'registros';
    this.cargandoRegistros = true;
    this.registrosPersonal = [];
    this.fotosRegistros = [];
    this.registroDetalle = null;
    this.errorModal = '';

    forkJoin({
      registros: this.personalNovedadesService.getPersonalNovedades(),
      fotos: this.personalNovedadesService.getFotosPersonal().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ registros, fotos }) => {
        this.registrosPersonal = Array.isArray(registros) ? registros : [];
        this.fotosRegistros = Array.isArray(fotos) ? fotos : [];
        this.cargandoRegistros = false;
      },
      error: () => {
        this.cargandoRegistros = false;
        this.errorModal = 'No se pudieron cargar los registros de personal.';
      }
    });
  }

  abrirDetalleRegistro(registro: PersonalNovedadResumen): void {
    this.registroDetalle = registro;
    this.detalleRegistroCompleto = null;
    this.cargandoDetalleRegistro = true;
    this.modalActivo = 'detalle-registro';
    this.errorModal = '';

    this.personalNovedadesService.getPersonalNovedadDetalle(registro.id).subscribe({
      next: (detalle) => {
        this.detalleRegistroCompleto = detalle;
        this.cargandoDetalleRegistro = false;
      },
      error: () => {
        this.detalleRegistroCompleto = {
          ...registro,
          hijos: [],
          cursos: [],
          medallas: []
        };
        this.cargandoDetalleRegistro = false;
      }
    });
  }

  volverARegistros(): void {
    this.modalActivo = 'registros';
    this.registroDetalle = null;
    this.detalleRegistroCompleto = null;
    this.cargandoDetalleRegistro = false;
  }

  abrirEditarRegistro(registro: PersonalNovedadResumen): void {
    this.registroEditando = registro;
    this.errorModal = '';
    this.editForm.reset({
      apellidos_nombres: registro.apellidos_nombres || '',
      cc: String(registro.cc || ''),
      relacion_mando: registro.relacion_mando || '',
      ciclo: registro.ciclo || '',
      actividad: registro.actividad || '',
      ubicacion: registro.ubicacion || '',
      cargo_especialidad: registro.cargo_especialidad || '',
      sexo: registro.sexo || '',
      telefono: String(registro.telefono || ''),
      rh: registro.rh || '',
      estado_civil: registro.estado_civil || '',
      escolaridad: registro.escolaridad || '',
      correo_personal: registro.correo_personal || '',
      correo_institucional: registro.correo_institucional || '',
      fecha_inicio_novedad: registro.fecha_inicio_novedad || '',
      fecha_termino_novedad: registro.fecha_termino_novedad || '',
      unidad_usuario: registro.unidad_usuario || '',
      nivel_unidad: registro.nivel_unidad || ''
    });
    this.modalActivo = 'editar-registro';
  }

  guardarEdicionRegistro(): void {
    if (!this.registroEditando) {
      return;
    }

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      this.errorModal = 'Revise los campos obligatorios antes de guardar.';
      return;
    }

    const value = this.editForm.getRawValue();
    const actualizado: PersonalNovedadResumen = {
      ...this.registroEditando,
      apellidos_nombres: String(value.apellidos_nombres || '').trim(),
      cc: Number(value.cc || 0),
      relacion_mando: String(value.relacion_mando || '').trim(),
      ciclo: String(value.ciclo || '').trim(),
      actividad: String(value.actividad || '').trim(),
      ubicacion: String(value.ubicacion || '').trim(),
      cargo_especialidad: String(value.cargo_especialidad || '').trim(),
      sexo: String(value.sexo || '').trim(),
      telefono: String(value.telefono || '').trim(),
      rh: String(value.rh || '').trim(),
      estado_civil: String(value.estado_civil || '').trim(),
      escolaridad: String(value.escolaridad || '').trim(),
      correo_personal: String(value.correo_personal || '').trim(),
      correo_institucional: String(value.correo_institucional || '').trim(),
      fecha_inicio_novedad: String(value.fecha_inicio_novedad || '').trim(),
      fecha_termino_novedad: String(value.fecha_termino_novedad || '').trim(),
      unidad_usuario: String(value.unidad_usuario || '').trim(),
      nivel_unidad: String(value.nivel_unidad || '').trim()
    };

    this.registrosPersonal = this.registrosPersonal.map((item) =>
      item.id === actualizado.id ? actualizado : item
    );

    if (this.registroDetalle?.id === actualizado.id) {
      this.registroDetalle = actualizado;
    }

    if (this.detalleRegistroCompleto?.id === actualizado.id) {
      this.detalleRegistroCompleto = {
        ...this.detalleRegistroCompleto,
        ...actualizado
      };
    }

    this.registroEditando = actualizado;
    this.mensaje = 'Cambios actualizados en la vista actual del registro.';
    this.modalActivo = 'registros';
  }

  abrirVisorFoto(url: string, nombre: string): void {
    this.fotoActiva = { url, nombre };
    this.modalActivo = 'visor-foto';
  }

  descargarFotoActiva(): void {
    if (!this.fotoActiva) {
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = this.fotoActiva.url;
    anchor.download = this.fotoActiva.nombre || 'foto-personal';
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  descargarFoto(url: string, nombre: string): void {
    if (!url) {
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = nombre || 'foto-personal';
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  descargarFotosSeleccionadas(): void {
    this.fotosSeleccionadas.forEach((foto) => {
      this.descargarFoto(foto.previewUrl, foto.archivo.name);
    });
  }

  descargarFotosDetalle(): void {
    this.fotosDetalleRegistro.forEach((foto) => {
      this.descargarFoto(foto.foto || '', foto.nombre || `foto-${foto.id_foto}`);
    });
  }

  cerrarModal(): void {
    this.modalActivo = null;
    this.errorModal = '';
    this.registroDetalle = null;
    this.detalleRegistroCompleto = null;
    this.registroEditando = null;
    this.cargandoDetalleRegistro = false;
    this.fotoActiva = null;
    this.arrastrandoFotos = false;
  }

  guardarPersonal(): void {
    if (!this.puedeCrearPersonal) {
      this.mensaje = 'No tiene permiso para crear registros en este módulo.';
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorGuardado = 'Complete los campos obligatorios del formulario principal.';
      return;
    }

    this.guardando = true;
    this.errorGuardado = '';
    this.mensaje = '';

    const rawValue = this.form.getRawValue();
    const payload: PersonalNovedadPayload = {
      id_grado: Number(rawValue.id_grado || 0),
      apellidos_nombres: String(rawValue.apellidos_nombres || '').trim(),
      cc: String(rawValue.cc || '').trim(),
      relacion_mando: String(rawValue.relacion_mando || '').trim(),
      ciclo: String(rawValue.ciclo || '').trim(),
      actividad: String(rawValue.actividad || '').trim(),
      ubicacion: String(rawValue.ubicacion || '').trim(),
      cargo_especialidad: String(rawValue.cargo_especialidad || '').trim(),
      sexo: String(rawValue.sexo || '').trim(),
      telefono: String(rawValue.telefono || '').trim(),
      rh: String(rawValue.rh || '').trim(),
      contacto_emergencia: String(rawValue.contacto_emergencia || '').trim(),
      telefono_emergencia: String(rawValue.telefono_emergencia || '').trim(),
      parentesco: String(rawValue.parentesco || '').trim(),
      fecha_inicio_novedad: String(rawValue.fecha_inicio_novedad || '').trim(),
      fecha_termino_novedad: String(rawValue.fecha_termino_novedad || '').trim(),
      estado_civil: String(rawValue.estado_civil || '').trim(),
      escolaridad: String(rawValue.escolaridad || '').trim(),
      correo_personal: String(rawValue.correo_personal || '').trim(),
      correo_institucional: String(rawValue.correo_institucional || '').trim(),
      actitud_psicofisica: String(rawValue.actitud_psicofisica || '').trim(),
      porcentaje_discapacidad: Number(rawValue.porcentaje_discapacidad || 0),
      usuario_ingreso: String(rawValue.usuario_ingreso || '').trim(),
      nivel_unidad: String(rawValue.nivel_unidad || '').trim(),
      unidad_usuario: String(rawValue.unidad_usuario || '').trim()
    };

    this.personalNovedadesService
      .crearPersonalNovedad(
        payload,
        this.cursosSeleccionados,
        this.hijosRegistrados,
        this.medallasRegistradas,
        this.fotosSeleccionadas.map((foto) => foto.archivo)
      )
      .subscribe({
        next: () => {
          this.guardando = false;
          this.mensaje = 'Cargue de personal Coate guardado correctamente.';
          this.resetFormulario();
        },
        error: () => {
          this.guardando = false;
          this.errorGuardado = 'No se pudo guardar el cargue. Verifique el contrato del endpoint /api/personal.';
        }
      });
  }

  guardarGrado(): void {
    if (this.gradoForm.invalid) {
      this.gradoForm.markAllAsTouched();
      this.errorModal = 'Complete los datos del grado.';
      return;
    }

    const value = this.gradoForm.getRawValue();
    const payload = {
      nombre: String(value.nombre || '').trim(),
      abreviatura: String(value.abreviatura || '').trim(),
      nivel: Number(value.nivel || 0)
    };

    this.personalNovedadesService.crearGrado(payload).subscribe({
      next: () => {
        this.cargarCatalogos();
        this.cerrarModal();
      },
      error: () => {
        this.errorModal = 'No se pudo crear el grado.';
      }
    });
  }

  guardarUnidad(): void {
    if (this.unidadForm.invalid) {
      this.unidadForm.markAllAsTouched();
      this.errorModal = 'Complete los datos de la unidad.';
      return;
    }

    const value = this.unidadForm.getRawValue();
    const payload = {
      sigla: String(value.sigla || '').trim().toUpperCase(),
      nombre: String(value.nombre || '').trim(),
      nivel: String(value.nivel || 'OTRA')
    };

    this.personalNovedadesService.crearUnidad(payload).subscribe({
      next: () => {
        this.cargarCatalogos();
        this.cerrarModal();
      },
      error: () => {
        this.errorModal = 'No se pudo crear la unidad.';
      }
    });
  }

  guardarCursoCatalogo(): void {
    if (this.cursoForm.invalid) {
      this.cursoForm.markAllAsTouched();
      this.errorModal = 'Complete los datos del curso.';
      return;
    }

    const value = this.cursoForm.getRawValue();
    const payload = {
      nombre: String(value.nombre || '').trim(),
      descripcion: String(value.descripcion || '').trim()
    };

    this.personalNovedadesService.crearCursoCombate(payload).subscribe({
      next: () => {
        this.cargarCatalogos();
        this.cerrarModal();
      },
      error: () => {
        this.errorModal = 'No se pudo crear el curso.';
      }
    });
  }

  guardarHijo(): void {
    if (this.hijoForm.invalid) {
      this.hijoForm.markAllAsTouched();
      this.errorModal = 'Complete los datos del hijo.';
      return;
    }

    this.hijosRegistrados = [...this.hijosRegistrados, this.hijoForm.getRawValue() as HijoPayload];
    this.cerrarModal();
  }

  guardarMedalla(): void {
    if (this.medallaForm.invalid) {
      this.medallaForm.markAllAsTouched();
      this.errorModal = 'Complete los datos de la medalla.';
      return;
    }

    const value = this.medallaForm.getRawValue();
    const payload: MedallaPayload = {
      nombre: String(value.nombre || '').trim(),
      fecha_adquisicion: String(value.fecha_adquisicion || '').trim(),
      descripcion: String(value.descripcion || '').trim()
    };

    if (!payload.nombre) {
      this.errorModal = 'El nombre de la medalla es obligatorio.';
      return;
    }

    this.medallasRegistradas = [...this.medallasRegistradas, payload];
    this.cerrarModal();
  }

  agregarCursoSeleccionado(): void {
    if (!this.cursoSeleccionActual) {
      return;
    }

    const curso = this.cursosCatalogo.find((item) => String(item.id) === this.cursoSeleccionActual);

    if (!curso) {
      return;
    }

    const yaExiste = this.cursosSeleccionados.some((item) => item.id === curso.id);
    if (yaExiste) {
      this.cursoSeleccionActual = '';
      return;
    }

    this.cursosSeleccionados = [...this.cursosSeleccionados, curso];
    this.cursoSeleccionActual = '';
  }

  removerCurso(cursoId: number): void {
    this.cursosSeleccionados = this.cursosSeleccionados.filter((curso) => curso.id !== cursoId);
  }

  removerHijo(index: number): void {
    this.hijosRegistrados = this.hijosRegistrados.filter((_, itemIndex) => itemIndex !== index);
  }

  removerMedalla(index: number): void {
    this.medallasRegistradas = this.medallasRegistradas.filter((_, itemIndex) => itemIndex !== index);
  }

  onFotosSeleccionadas(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.agregarFotos(files);
    input.value = '';
  }

  onDragOverFotos(event: DragEvent): void {
    event.preventDefault();
    this.arrastrandoFotos = true;
  }

  onDragLeaveFotos(event: DragEvent): void {
    event.preventDefault();
    this.arrastrandoFotos = false;
  }

  onDropFotos(event: DragEvent): void {
    event.preventDefault();
    this.arrastrandoFotos = false;
    const files = Array.from(event.dataTransfer?.files ?? []).filter((file) =>
      file.type.startsWith('image/')
    );
    this.agregarFotos(files);
  }

  removerFoto(index: number): void {
    const foto = this.fotosSeleccionadas[index];
    if (foto) {
      URL.revokeObjectURL(foto.previewUrl);
    }

    this.fotosSeleccionadas = this.fotosSeleccionadas.filter((_, itemIndex) => itemIndex !== index);
  }

  trackByNombre(_: number, item: { nombre: string }): string {
    return item.nombre;
  }

  trackById(_: number, item: { id: number }): number {
    return item.id;
  }

  trackByTexto(_: number, item: string): string {
    return item;
  }

  trackByNombreCompleto(_: number, item: { nombre_completo: string }): string {
    return item.nombre_completo;
  }

  private cargarCatalogos(): void {
    this.cargandoCatalogos = true;
    this.errorCatalogos = '';

    forkJoin({
      grados: this.personalNovedadesService.getGrados().pipe(catchError(() => of([]))),
      unidades: this.personalNovedadesService.getUnidades().pipe(catchError(() => of([]))),
      cursos: this.personalNovedadesService.getCursosCombate().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ grados, unidades, cursos }) => {
        this.grados = grados as Grado[];
        this.unidades = unidades as Unidad[];
        this.cursosCatalogo = cursos as CursoCombate[];
        this.cargandoCatalogos = false;
      },
      error: () => {
        this.cargandoCatalogos = false;
        this.errorCatalogos = 'No se pudieron cargar los catálogos del formulario.';
      }
    });
  }

  private agregarFotos(files: File[]): void {
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        return;
      }

      const yaExiste = this.fotosSeleccionadas.some(
        (foto) =>
          foto.archivo.name === file.name &&
          foto.archivo.size === file.size &&
          foto.archivo.lastModified === file.lastModified
      );

      if (yaExiste) {
        return;
      }

      this.fotosSeleccionadas = [
        ...this.fotosSeleccionadas,
        {
          archivo: file,
          previewUrl: URL.createObjectURL(file)
        }
      ];
    });
  }

  private resetFormulario(): void {
    this.form.reset({
      id_grado: '',
      apellidos_nombres: '',
      cc: '',
      relacion_mando: '',
      ciclo: '',
      actividad: '',
      ubicacion: '',
      cargo_especialidad: '',
      sexo: '',
      telefono: '',
      rh: '',
      contacto_emergencia: '',
      telefono_emergencia: '',
      parentesco: '',
      fecha_inicio_novedad: '',
      fecha_termino_novedad: '',
      estado_civil: '',
      escolaridad: '',
      correo_personal: '',
      correo_institucional: '',
      actitud_psicofisica: '',
      porcentaje_discapacidad: 0,
      usuario_ingreso: localStorage.getItem('usuario') || '',
      nivel_unidad: 'OTRA',
      unidad_usuario: ''
    });

    this.cursoSeleccionActual = '';
    this.cursosSeleccionados = [];
    this.hijosRegistrados = [];
    this.medallasRegistradas = [];
    this.fotosSeleccionadas.forEach((foto) => URL.revokeObjectURL(foto.previewUrl));
    this.fotosSeleccionadas = [];
  }
}
