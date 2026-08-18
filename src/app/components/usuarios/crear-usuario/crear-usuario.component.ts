import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import { UsuariosService } from '../../../services/usuarios.service';
import { environment } from '../../../../environments/environment';

interface FotoPersonal {
  id?: number;
  id_foto?: number;
  ruta_foto?: string | null;
  foto_path?: string | null;
  foto?: string | null;
  url?: string | null;
  fecha_subida?: string | null;
}

interface FotoPersonalVista extends FotoPersonal {
  urlResuelta: string;
}

@Component({
  selector: 'app-crear-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './crear-usuario.component.html',
  styleUrls: ['./crear-usuario.component.css']
})
export class CrearUsuarioComponent implements OnInit {

  @Input() usuario: any = null;
  @Output() cerrar = new EventEmitter();
  @Output() actualizado = new EventEmitter();

  personaConfirmada = false;

  form!: FormGroup;

  grados: any[] = [];
  roles: any[] = [];
  paginas: any[] = [];
  personalRegistros: any[] = [];
  nivelesUnidad = [
    { value: 'EJC', label: 'EJC' },
    { value: 'DIV', label: 'DIV' },
    { value: 'BR', label: 'BR' },
    { value: 'BAT', label: 'BAT' },
    { value: 'CIA', label: 'CIA' },
    { value: 'OTRA', label: 'OTRA' }
  ];

  mostrarPermisos = false;
  catalogosError = '';
  autofillError = '';
  cargandoAutofill = false;
  guardando = false;
  guardadoError = '';
  gruposPermisosExpandidos: Record<string, boolean> = {};

  preview: string | null = null;
  fotosPersonal: FotoPersonal[] = [];
  fotosPersonalVista: FotoPersonalVista[] = [];
  // Compatibilidad con métodos legacy no utilizados por la plantilla.
  fotoSeleccionada: File | null = null;
  fotoPrincipalUrl: string | null = null;
  fotoSeleccionadaIndex = 0;
  cargandoFotosPersonal = false;
  private seleccionPersonalVersion = 0;

  servidorArchivos = environment.api.filesBaseUrl;

  constructor(
    private fb: FormBuilder,
    private usuariosService: UsuariosService,
    private router: Router
  ) {}

  ngOnInit() {
    this.personaConfirmada = !!this.usuario;

    this.form = this.fb.group({
      cc: [''],
      personal_cc: [''],
      id_personal_novedad: [''],
      nombre_completo: ['', [Validators.required]],
      correo: ['', [Validators.required, Validators.email]],
      usuario: ['', [Validators.required]],
      password: ['', [Validators.minLength(8)]],
      confirmar_password: [''],
      grado_id: ['', [Validators.required]],
      nivel_unidad: ['', [Validators.required]],
      unidad: ['', [Validators.required]],
      rol_id: ['', [Validators.required]],
      activo: [true]
    });

    this.sincronizarControlesAutofill();
    this.cargarDatos();
  }

  confirmarPersonaRegistrada(): void {
    this.personaConfirmada = true;
    this.sincronizarControlesAutofill();
  }

  irAPersonal(): void {
    this.router.navigate(['/personal/cargue']);
  }

  /* =====================================================
     CARGAR DATOS
  ===================================================== */

  cargarDatos() {

    forkJoin({

      grados: this.usuariosService.getGrados(),
      roles: this.usuariosService.getRoles(),
      paginas: this.usuariosService.getPaginas(),
      personal: this.usuariosService.getPersonalRegistros().pipe(catchError(() => of([])))

    }).subscribe({
      next: (data: any) => {

        this.catalogosError = '';
        this.grados = data.grados;
        this.roles = data.roles;
        this.personalRegistros = Array.isArray(data.personal) ? data.personal : [];

        this.paginas = data.paginas.map((p: any) => {

          const permisoUsuario = this.usuario?.permisos?.find(
            (x: any) => x.pagina === p.nombre
          );

          return {
            ...p,
            tiene_permiso: permisoUsuario?.tiene_permiso ?? false,
            ver: permisoUsuario?.ver ?? false,
            crear: permisoUsuario?.crear ?? false,
            editar: permisoUsuario?.editar ?? false,
            eliminar: permisoUsuario?.eliminar ?? false
          };

        });

        this.inicializarGruposPermisos();

        if (this.usuario) {

          this.form.patchValue({
            cc: this.usuario.cc || '',
            id_personal_novedad: this.usuario.id_personal_novedad || '',
            nombre_completo: this.usuario.nombre,
            correo: this.usuario.correo,
            usuario: this.usuario.usuario,
            grado_id: this.usuario.grado_id,
            nivel_unidad: this.usuario.nivel_unidad || '',
            unidad: this.usuario.unidad || this.usuario.unidad_usuario || this.usuario.batallon || this.usuario.brigada || this.usuario.division || '',
            rol_id: this.usuario.rol_id,
            activo: this.usuario.activo ?? true
          });

          this.preview = this.obtenerFotoPersonal(this.usuario);
          const idPersonalEdicion = Number(this.usuario.id_personal_novedad || 0);
          if (idPersonalEdicion) {
            this.cargandoFotosPersonal = true;
            this.usuariosService.getPersonalDetalle(idPersonalEdicion).subscribe({
              next: (detalle: any) => {
                this.cargarFotosDesdeDetalle(detalle);
                this.cargandoFotosPersonal = false;
              },
              error: () => {
                this.cargandoFotosPersonal = false;
              }
            });
          }

        }

        this.sincronizarControlesAutofill();

      },
      error: (error: HttpErrorResponse) => {
        this.grados = [];
        this.roles = [];
        this.paginas = [];
        this.catalogosError = error.status === 404
          ? 'No se pudieron cargar los catalogos. El backend no publica las rutas de grados, roles o paginas configuradas.'
          : 'No se pudieron cargar los catalogos del formulario. Verifique la conexion con el backend.';
      }
    });

  }

  /* =====================================================
     MODAL PERMISOS
  ===================================================== */

  abrirPermisos() {
    this.inicializarGruposPermisos();
    this.mostrarPermisos = true;
  }

  cerrarPermisos() {
    this.mostrarPermisos = false;
  }

  /* =====================================================
     FOTO USUARIO
  ===================================================== */

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (file) {
      this.procesarFoto(file);
    }

    // Permite volver a seleccionar el mismo archivo después de procesarlo.
    input.value = '';
  }

  private procesarFoto(file: File): void {
    if (!file.type.startsWith('image/')) {
      return;
    }

    this.fotoSeleccionada = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.preview = typeof reader.result === 'string' ? reader.result : null;
    };
    reader.onerror = () => {
      this.fotoSeleccionada = null;
      this.preview = null;
    };
    reader.readAsDataURL(file);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    const file = event.dataTransfer?.files?.[0] ?? null;
    if (file) {
      this.procesarFoto(file);
    }

  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  onPersonalSeleccionado(): void {
    const personalId = Number(this.form.value.personal_cc || 0);
    const persona = this.personalRegistros.find((item) => Number(item.id) === personalId);
    const cc = persona?.cc;
    const version = ++this.seleccionPersonalVersion;
    this.preview = null;
    this.fotosPersonal = [];
    this.fotosPersonalVista = [];
    this.fotoPrincipalUrl = null;
    this.fotoSeleccionadaIndex = 0;

    if (!cc) {
      this.autofillError = '';
      this.form.patchValue({
        cc: '',
        nombre_completo: '',
        correo: '',
        grado_id: '',
        nivel_unidad: '',
        unidad: ''
      });
      this.sincronizarControlesAutofill();
      return;
    }

    this.cargandoAutofill = true;
    this.autofillError = '';

    this.usuariosService.getAutofillUsuario(cc).subscribe({
      next: (data: any) => {
        if (version !== this.seleccionPersonalVersion) {
          return;
        }
        this.form.patchValue({
          cc: String(data.cc ?? ''),
          id_personal_novedad: String(data.id_personal_novedad ?? ''),
          nombre_completo: data.nombre_completo ?? '',
          correo: data.correo ?? '',
          grado_id: data.grado_id ?? '',
          nivel_unidad: data.nivel_unidad ?? '',
          unidad: data.unidad_usuario ?? ''
        });

        const idPersonal = personalId || Number(data.id_personal_novedad || 0);
        if (idPersonal) {
          this.cargandoFotosPersonal = true;
          this.usuariosService.getPersonalDetalle(idPersonal).subscribe({
            next: (detalle: any) => {
              if (version === this.seleccionPersonalVersion) {
                this.cargarFotosDesdeDetalle(detalle);
                this.cargandoAutofill = false;
                this.cargandoFotosPersonal = false;
              }
            },
            error: () => {
              if (version === this.seleccionPersonalVersion) {
                this.cargandoAutofill = false;
                this.cargandoFotosPersonal = false;
              }
            }
          });
        } else {
          this.cargandoAutofill = false;
          this.cargandoFotosPersonal = false;
        }

        this.sincronizarControlesAutofill();
      },
      error: () => {
        if (version !== this.seleccionPersonalVersion) {
          return;
        }
        this.cargandoAutofill = false;
        this.autofillError = 'No se pudo autollenar la información del personal seleccionado.';
        this.sincronizarControlesAutofill();
      }
    });
  }

  /* =====================================================
     GUARDAR USUARIO
  ===================================================== */

  guardar() {
    this.guardadoError = '';

    const password = String(this.form.get('password')?.value || '').trim();
    const confirmarPassword = String(this.form.get('confirmar_password')?.value || '').trim();

    if (!this.usuario && !this.personaConfirmada) {
      this.guardadoError = 'Confirme primero que la persona está registrada en Personal.';
      return;
    }

    if (!this.usuario && !String(this.form.get('cc')?.value || '').trim()) {
      this.guardadoError = 'Seleccione una persona registrada antes de crear el usuario.';
      return;
    }

    if (password !== confirmarPassword) {
      this.guardadoError = 'La contraseña y su confirmación no coinciden.';
      this.form.get('confirmar_password')?.setErrors({ mismatch: true });
      return;
    }

    if (this.form.invalid || (!this.usuario && !password)) {
      this.form.markAllAsTouched();
      if (!this.usuario && !password) {
        this.form.get('password')?.setErrors({ required: true });
      }
      return;
    }

    const formData = new FormData();
    const raw = this.form.getRawValue();

    const cc = String(raw.cc || '').trim();
    const nombreCompleto = String(raw.nombre_completo || '').trim();
    const correo = String(raw.correo || '').trim();
    const usuario = String(raw.usuario || '').trim();
    const gradoId = String(raw.grado_id || '').trim();
    const nivelUnidad = String(raw.nivel_unidad || '').trim();
    const unidadUsuario = String(raw.unidad || '').trim();
    const rolId = String(raw.rol_id || '').trim();
    const activo = !!raw.activo;

    if (cc) {
      formData.append("cc", cc);
    }

    const idPersonal = String(raw.id_personal_novedad || this.personalRegistros.find((item) => String(item.cc) === cc)?.id || '').trim();
    if (idPersonal) {
      formData.append('id_personal_novedad', String(idPersonal));
    }

    formData.append("nombre_completo", nombreCompleto);
    formData.append("correo", correo);

    formData.append("usuario", usuario);

    if (password) {
      formData.append("password", password);
    }

    formData.append("grado_id", gradoId);

    formData.append("nivel_unidad", nivelUnidad);
    formData.append("unidad_usuario", unidadUsuario);
    formData.append("rol_id", rolId);
    formData.append("activo", String(activo));

    formData.append("permisos", JSON.stringify(this.paginas));

    /* =========================
       EDITAR
    ========================= */

    if (this.usuario) {

      this.guardando = true;
      this.usuariosService
        .actualizarUsuario(this.usuario.id, formData)
        .subscribe({
          next: () => {
            this.guardando = false;
            alert("Usuario actualizado");
            this.actualizado.emit();
          },
          error: (error: HttpErrorResponse) => {
            this.guardando = false;
            this.guardadoError = this.obtenerMensajeError(error, 'No se pudo actualizar el usuario.');
          }
        });

    }

    /* =========================
       CREAR
    ========================= */

    else {

      this.guardando = true;
      this.usuariosService
        .crearUsuario(formData)
        .subscribe({
          next: () => {
            this.guardando = false;
            alert("Usuario creado");
            this.actualizado.emit();
            this.resetearCreacion();
          },
          error: (error: HttpErrorResponse) => {
            this.guardando = false;
            this.guardadoError = this.obtenerMensajeError(error, 'No se pudo crear el usuario.');
          }
        });

    }

  }

  /* =====================================================
     FOTO
  ===================================================== */

  obtenerFotoPersonal(personal: any): string | null {
    const foto = Array.isArray(personal?.fotos) ? personal.fotos[0] : null;
    return this.resolverUrlFoto(foto ?? personal);
  }

  resolverUrlFoto(foto: FotoPersonal | any): string | null {
    const ruta = foto?.url ?? foto?.foto ?? foto?.ruta_foto ?? foto?.foto_path ?? null;
    if (!ruta) return null;

    const normalizada = String(ruta).replace(/\\/g, '/').trim();
    if (/^(https?:|data:)/i.test(normalizada)) return normalizada;

    const hostArchivos = this.servidorArchivos.replace(/\/files\/?$/, '');
    if (/^\/(files|files-matriz|files-documentos)\//i.test(normalizada)) {
      return `${hostArchivos}${normalizada}`;
    }

    let rutaLimpia = normalizada.replace(/^\/+/, '')
      .replace(/^carpeta_matriz_documentos\//, '')
      .replace(/^files-matriz\//, '')
      .replace(/^files\//, '')
      .replace(/^files-documentos\//, '')
      .replace(/^uploads\//, '');
    const esFotoPersonal = normalizada.includes('/fotos_personal/') || rutaLimpia.startsWith('fotos_personal/');
    const base = esFotoPersonal ? `${hostArchivos}/files-matriz` : this.servidorArchivos;
    const segmentos = rutaLimpia.split('/').filter(Boolean).map((segmento) => {
      try { return encodeURIComponent(decodeURIComponent(segmento)); } catch { return encodeURIComponent(segmento); }
    });
    return segmentos.length ? `${base}/${segmentos.join('/')}` : null;
  }

  onFotoError(): void {
    this.avanzarFotoPrincipal();
  }

  seleccionarFoto(foto: FotoPersonalVista, index: number): void {
    this.fotoSeleccionadaIndex = index;
    this.fotoPrincipalUrl = foto.urlResuelta;
    this.preview = this.fotoPrincipalUrl;
  }

  onMiniaturaError(index: number): void {
    this.fotosPersonalVista = this.fotosPersonalVista.filter((_, itemIndex) => itemIndex !== index);
    if (!this.fotosPersonalVista.length) {
      this.fotoPrincipalUrl = null;
      this.preview = null;
      this.fotoSeleccionadaIndex = 0;
      return;
    }
    this.fotoSeleccionadaIndex = Math.min(this.fotoSeleccionadaIndex, this.fotosPersonalVista.length - 1);
  }

  private cargarFotosDesdeDetalle(detalle: any): void {
    this.fotosPersonal = Array.isArray(detalle?.fotos) ? detalle.fotos : [];
    this.fotosPersonalVista = this.fotosPersonal
      .map((foto) => ({ ...foto, urlResuelta: this.resolverUrlFoto(foto) }))
      .filter((foto): foto is FotoPersonalVista => !!foto.urlResuelta);
    this.fotoSeleccionadaIndex = 0;
    this.fotoPrincipalUrl = this.fotosPersonalVista[0]?.urlResuelta ?? null;
    this.preview = this.fotoPrincipalUrl;
  }

  private avanzarFotoPrincipal(): void {
    if (this.fotoSeleccionadaIndex + 1 < this.fotosPersonalVista.length) {
      this.fotoSeleccionadaIndex += 1;
      this.fotoPrincipalUrl = this.fotosPersonalVista[this.fotoSeleccionadaIndex].urlResuelta;
      this.preview = this.fotoPrincipalUrl;
      return;
    }
    this.fotoPrincipalUrl = null;
    this.preview = null;
  }

  trackById(_: number, item: { id: number }) {
    return item.id;
  }

  trackByFoto(index: number, foto: FotoPersonalVista): number | string {
    return foto.id ?? foto.id_foto ?? index;
  }

  get esEdicion(): boolean {
    return !!this.usuario;
  }

  get passwordEsRequerido(): boolean {
    return !this.esEdicion;
  }

  campoInvalido(nombre: string): boolean {
    const control = this.form.get(nombre);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  get paginasAgrupadas(): Array<{
    menu: string;
    items: Array<{
      subgrupo: string;
      paginas: any[];
    }>;
  }> {
    const grupos = new Map<string, Map<string, any[]>>();

    this.paginas.forEach((pagina) => {
      const segmentos = String(pagina?.ruta || '')
        .split('/')
        .filter(Boolean);

      const menu = this.formatearSegmento(segmentos[0] || 'general');
      const subgrupo = this.formatearSegmento(segmentos[1] || 'principal');

      if (!grupos.has(menu)) {
        grupos.set(menu, new Map<string, any[]>());
      }

      const subgrupos = grupos.get(menu)!;
      if (!subgrupos.has(subgrupo)) {
        subgrupos.set(subgrupo, []);
      }

      subgrupos.get(subgrupo)!.push(pagina);
    });

    return Array.from(grupos.entries()).map(([menu, subgrupos]) => ({
      menu,
      items: Array.from(subgrupos.entries()).map(([subgrupo, paginas]) => ({
        subgrupo,
        paginas
      }))
    }));
  }

  trackByGrupo(_: number, item: { menu: string }) {
    return item.menu;
  }

  trackBySubgrupo(_: number, item: { subgrupo: string }) {
    return item.subgrupo;
  }

  estaGrupoExpandido(menu: string): boolean {
    return this.gruposPermisosExpandidos[menu] ?? true;
  }

  toggleGrupoPermisos(menu: string): void {
    const estaAbierto = this.estaGrupoExpandido(menu);
    const siguienteEstado: Record<string, boolean> = {};

    Object.keys(this.gruposPermisosExpandidos).forEach((clave) => {
      siguienteEstado[clave] = false;
    });

    siguienteEstado[menu] = !estaAbierto;
    this.gruposPermisosExpandidos = siguienteEstado;
  }

  private sincronizarControlesAutofill(): void {
    const personaSeleccionada = !!String(this.form?.get('cc')?.value || '').trim();
    const bloquearDatos = true;
    const bloquearCuenta = !this.usuario && !personaSeleccionada;
    const controles = ['grado_id', 'nivel_unidad', 'unidad'];

    controles.forEach((nombre) => {
      const control = this.form.get(nombre);
      if (!control) {
        return;
      }

      if (bloquearDatos) {
        control.disable({ emitEvent: false });
      } else {
        control.enable({ emitEvent: false });
      }
    });

    ['usuario', 'password', 'confirmar_password', 'rol_id'].forEach((nombre) => {
      const control = this.form.get(nombre);
      if (control) {
        bloquearCuenta
          ? control.disable({ emitEvent: false })
          : control.enable({ emitEvent: false });
      }
    });
  }

  private resetearCreacion(): void {
    this.form.reset({
      cc: '',
      personal_cc: '',
      id_personal_novedad: '',
      nombre_completo: '',
      correo: '',
      usuario: '',
      password: '',
      confirmar_password: '',
      grado_id: '',
      nivel_unidad: '',
      unidad: '',
      rol_id: '',
      activo: true
    });
    this.personaConfirmada = false;
    this.preview = null;
    this.fotoSeleccionada = null;
    this.fotosPersonal = [];
    this.fotosPersonalVista = [];
    this.fotoPrincipalUrl = null;
    this.fotoSeleccionadaIndex = 0;
    this.sincronizarControlesAutofill();
  }

  private formatearSegmento(valor: string): string {
    return valor
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (letra) => letra.toUpperCase());
  }

  private inicializarGruposPermisos(): void {
    const estadoActual = { ...this.gruposPermisosExpandidos };
    this.gruposPermisosExpandidos = {};

    this.paginasAgrupadas.forEach((grupo, index) => {
      this.gruposPermisosExpandidos[grupo.menu] = estadoActual[grupo.menu] ?? index === 0;
    });
  }

  /* =====================================================
     TOGGLE ACCESO
  ===================================================== */

  toggleAcceso(p: any) {

    if (p.tiene_permiso) {

      p.ver = true;
      p.crear = true;
      p.editar = true;
      p.eliminar = true;

    } else {

      p.ver = false;
      p.crear = false;
      p.editar = false;
      p.eliminar = false;

    }

  }

  /* =====================================================
     VALIDAR PERMISOS SECUNDARIOS
  ===================================================== */

  togglePermisoSecundario(p: any) {

    if (!p.ver && !p.crear && !p.editar && !p.eliminar) {

      p.tiene_permiso = false;

    }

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
