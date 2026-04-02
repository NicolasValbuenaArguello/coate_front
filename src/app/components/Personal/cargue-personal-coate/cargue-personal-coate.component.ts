import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';

import { PermisoService } from '../../../services/permiso.service';
import {
  CursoCombate,
  Grado,
  HijoPayload,
  PersonalNovedadPayload,
  PersonalNovedadResumen,
  PersonalNovedadesService,
  Unidad
} from '../../../services/personal-novedades.service';

type ModalTipo = 'grado' | 'unidad' | 'curso' | 'hijo' | 'fotos' | 'registros' | null;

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

  grados: Grado[] = [];
  unidades: Unidad[] = [];
  cursosCatalogo: CursoCombate[] = [];
  registrosPersonal: PersonalNovedadResumen[] = [];

  cursosSeleccionados: CursoCombate[] = [];
  hijosRegistrados: HijoPayload[] = [];
  fotosSeleccionadas: FotoSeleccionada[] = [];

  readonly nivelesUnidad = ['EJC', 'DIV', 'BR', 'BAT', 'CIA', 'OTRA'];
  readonly relacionMandoOpciones = ['Orgánico', 'Agregado', 'Apoyo', 'Comisión', 'Temporal'];
  readonly sexoOpciones = ['Masculino', 'Femenino', 'Otro'];
  readonly rhOpciones = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
  readonly estadoCivilOpciones = ['Soltero', 'Casado', 'Unión libre', 'Divorciado', 'Viudo'];
  readonly escolaridadOpciones = ['Primaria', 'Bachiller', 'Técnico', 'Tecnólogo', 'Profesional', 'Posgrado'];
  readonly actitudOpciones = ['Apto', 'Con restricciones', 'No apto', 'En evaluación'];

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

  abrirModal(tipo: Exclude<ModalTipo, null | 'registros'>): void {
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
  }

  abrirRegistros(): void {
    if (!this.puedeVerRegistrosPersonal) {
      this.mensaje = 'No tiene permiso para ver registros en este módulo.';
      return;
    }

    this.modalActivo = 'registros';
    this.cargandoRegistros = true;
    this.registrosPersonal = [];
    this.errorModal = '';

    this.personalNovedadesService.getPersonalNovedades().subscribe({
      next: (registros) => {
        this.registrosPersonal = Array.isArray(registros) ? registros : [];
        this.cargandoRegistros = false;
      },
      error: () => {
        this.cargandoRegistros = false;
        this.errorModal = 'No se pudieron cargar los registros de personal.';
      }
    });
  }

  cerrarModal(): void {
    this.modalActivo = null;
    this.errorModal = '';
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

    const formData = new FormData();

    Object.entries(payload).forEach(([key, value]) => {
      formData.append(key, value === null || value === undefined ? '' : String(value));
    });

    formData.append('cursos_relacionados', JSON.stringify(this.cursosSeleccionados));
    formData.append('hijos_relacionados', JSON.stringify(this.hijosRegistrados));

    this.fotosSeleccionadas.forEach((foto) => {
      formData.append('fotos', foto.archivo, foto.archivo.name);
    });

    this.personalNovedadesService.crearPersonalNovedad(formData).subscribe({
      next: () => {
        this.guardando = false;
        this.mensaje = 'Cargue de personal Coate guardado correctamente.';
        this.resetFormulario();
      },
      error: () => {
        this.guardando = false;
        this.errorGuardado = 'No se pudo guardar el cargue. Verifique el contrato del endpoint /api/personal-novedades.';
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

  agregarCursoSeleccionado(cursoId: string): void {
    const curso = this.cursosCatalogo.find((item) => String(item.id) === cursoId);

    if (!curso) {
      return;
    }

    const yaExiste = this.cursosSeleccionados.some((item) => item.id === curso.id);
    if (yaExiste) {
      return;
    }

    this.cursosSeleccionados = [...this.cursosSeleccionados, curso];
  }

  removerCurso(cursoId: number): void {
    this.cursosSeleccionados = this.cursosSeleccionados.filter((curso) => curso.id !== cursoId);
  }

  removerHijo(index: number): void {
    this.hijosRegistrados = this.hijosRegistrados.filter((_, itemIndex) => itemIndex !== index);
  }

  onFotosSeleccionadas(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    files.forEach((file) => {
      this.fotosSeleccionadas = [
        ...this.fotosSeleccionadas,
        {
          archivo: file,
          previewUrl: URL.createObjectURL(file)
        }
      ];
    });

    input.value = '';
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

    this.cursosSeleccionados = [];
    this.hijosRegistrados = [];
    this.fotosSeleccionadas.forEach((foto) => URL.revokeObjectURL(foto.previewUrl));
    this.fotosSeleccionadas = [];
  }
}
