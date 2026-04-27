import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { UsuariosService } from '../../../services/usuarios.service';
import { environment } from '../../../../environments/environment';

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

  preview: any = null;
  fotoSeleccionada: any = null;

  servidorArchivos = environment.api.filesBaseUrl;

  constructor(
    private fb: FormBuilder,
    private usuariosService: UsuariosService
  ) {}

  ngOnInit() {

    this.form = this.fb.group({
      cc: [''],
      personal_cc: [''],
      nombre_completo: ['', [Validators.required]],
      correo: ['', [Validators.required, Validators.email]],
      usuario: ['', [Validators.required]],
      password: [''],
      grado_id: ['', [Validators.required]],
      nivel_unidad: ['', [Validators.required]],
      unidad: ['', [Validators.required]],
      rol_id: ['', [Validators.required]],
      activo: [true]
    });

    this.sincronizarControlesAutofill();
    this.cargarDatos();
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
            nombre_completo: this.usuario.nombre,
            correo: this.usuario.correo,
            usuario: this.usuario.usuario,
            grado_id: this.usuario.grado_id,
            nivel_unidad: this.usuario.nivel_unidad || '',
            unidad: this.usuario.unidad || this.usuario.unidad_usuario || this.usuario.batallon || this.usuario.brigada || this.usuario.division || '',
            rol_id: this.usuario.rol_id,
            activo: this.usuario.activo ?? true
          });

          this.preview = this.usuario.foto || this.usuario.foto_path || null;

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

  onFileSelected(event: any) {

    const file = event.target.files[0];

    if (file) {

      this.fotoSeleccionada = file;

      const reader = new FileReader();

      reader.onload = (e: any) => {
        this.preview = e.target.result;
      };

      reader.readAsDataURL(file);
    }

  }

  onDrop(event: any) {

    event.preventDefault();

    const file = event.dataTransfer.files[0];

    this.onFileSelected({ target: { files: [file] } });

  }

  onDragOver(event: any) {
    event.preventDefault();
  }

  onPersonalSeleccionado(): void {
    const cc = this.form.value.personal_cc;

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
      if (!this.fotoSeleccionada) {
        this.preview = null;
      }
      this.sincronizarControlesAutofill();
      return;
    }

    this.cargandoAutofill = true;
    this.autofillError = '';

    this.usuariosService.getAutofillUsuario(cc).subscribe({
      next: (data: any) => {
        this.cargandoAutofill = false;
        this.form.patchValue({
          cc: String(data.cc ?? ''),
          nombre_completo: data.nombre_completo ?? '',
          correo: data.correo ?? '',
          grado_id: data.grado_id ?? '',
          nivel_unidad: data.nivel_unidad ?? '',
          unidad: data.unidad_usuario ?? ''
        });

        if (!this.fotoSeleccionada) {
          this.preview = data.foto || data.foto_path || null;
        }

        this.sincronizarControlesAutofill();
      },
      error: () => {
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

    if (this.form.invalid || (!this.usuario && !String(this.form.get('password')?.value || '').trim())) {
      this.form.markAllAsTouched();
      if (!this.usuario && !String(this.form.get('password')?.value || '').trim()) {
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
    const password = String(raw.password || '').trim();
    const gradoId = String(raw.grado_id || '').trim();
    const nivelUnidad = String(raw.nivel_unidad || '').trim();
    const unidadUsuario = String(raw.unidad || '').trim();
    const rolId = String(raw.rol_id || '').trim();
    const activo = !!raw.activo;

    if (cc) {
      formData.append("cc", cc);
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

    if (this.fotoSeleccionada) {
      formData.append("foto", this.fotoSeleccionada);
    }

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

  obtenerFoto(ruta: string) {

    if (!ruta) {
      return "assets/user.png";
    }

    const rutaNormalizada = String(ruta)
      .replace(/\\/g, '/')
      .trim();

    if (
      rutaNormalizada.startsWith('http://') ||
      rutaNormalizada.startsWith('https://') ||
      rutaNormalizada.startsWith('data:')
    ) {
      return rutaNormalizada;
    }

    if (
      rutaNormalizada.includes('/carpeta_matriz_documentos/fotos_personal/') ||
      rutaNormalizada.startsWith('carpeta_matriz_documentos/fotos_personal/') ||
      rutaNormalizada.includes('/fotos_personal/') ||
      rutaNormalizada.startsWith('fotos_personal/')
    ) {
      const rutaMatriz = rutaNormalizada
        .replace(/^.*carpeta_matriz_documentos\//, '')
        .replace(/^\/?carpeta_matriz_documentos\//, '')
        .replace(/^\/+/, '');

      return `${this.servidorArchivos.replace('/files', '/files-matriz')}/${rutaMatriz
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
        .join('/')}`;
    }

    const rutaLimpia = rutaNormalizada.replace("uploads/", "");

    return `${this.servidorArchivos}/${rutaLimpia}`;

  }

  trackById(_: number, item: { id: number }) {
    return item.id;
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
    const bloquear = !this.usuario && !!String(this.form?.get('cc')?.value || '').trim();
    const controles = ['grado_id', 'nivel_unidad', 'unidad'];

    controles.forEach((nombre) => {
      const control = this.form.get(nombre);
      if (!control) {
        return;
      }

      if (bloquear) {
        control.disable({ emitEvent: false });
      } else {
        control.enable({ emitEvent: false });
      }
    });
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
