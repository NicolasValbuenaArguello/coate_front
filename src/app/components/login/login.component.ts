import { CommonModule } from '@angular/common';
import { Component, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { MenuComponent } from '../menu/menu.component';

interface LoginFeatureCard {
  title: string;
  accent: string;
  details: string[];
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MenuComponent
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  private readonly maxIntentos = 5;
  private readonly tiempoBloqueoMs = 60_000;
  private touchStartX: number | null = null;

  readonly capacidades = [
    'Protección y supervivencia del soldado',
    'Optimización del desempeño del soldado',
    'Sistema de movilidad',
    'Sistema de logística militar',
    'Sistema de información, integración y comunicaciones',
    'Sistema de armamento',
    'Gestión de procesos'
  ];

  readonly infoCards: LoginFeatureCard[] = [
    {
      title: 'Sistemas de supervivencia, protección y preservación del soldado',
      accent: 'Protección',
      details: [
        'Intendencia.',
        'Optimización del desempeño del soldado.',
        'Alimentación de combate.',
        'Materiales multifuncionales avanzados.',
        'Sistemas de precisión guiada geográfica.',
        'Biomecánica y defensa NBQR.'
      ]
    },
    {
      title: 'Tecnologías de la información, comunicaciones y simulación',
      accent: 'Datos y C2',
      details: [
        'Sensores para mando y control.',
        'Guerra electrónica y ciberdefensa táctica.',
        'Desarrollo y transformación digital.',
        'Análisis del ciclo de vida de los sistemas.',
        'Análisis diagnóstico, predictivo y prescriptivo.',
        'Herramientas de visualización para la toma de decisiones.'
      ]
    },
    {
      title: 'Sistemas de armamento y misiles',
      accent: 'Defensa',
      details: [
        'Sistemas y tecnologías de municionamiento.',
        'Sistemas integrados de armas.',
        'Energías, municiones y manufactura.',
        'Espoletas y tecnologías de precisión.',
        'Dominio de trayectorias.',
        'Defensa contra misiles.'
      ]
    },
    {
      title: 'Gestión de procesos logísticos y desarrollo organizacional',
      accent: 'Logística',
      details: [
        'Ciencias militares.',
        'Ciencias sociales.',
        'Logística militar.',
        'Factor humano.'
      ]
    },
    {
      title: 'Sistemas, plataformas e infraestructura de movilidad',
      accent: 'Movilidad',
      details: [
        'Vehículos militares.',
        'Materiales.',
        'Supervivencia del vehículo terrestre.',
        'Arquitectura electrónica del vehículo.',
        'Energía y movilidad del vehículo terrestre.',
        'Robótica y sistemas autónomos.',
        'Sistemas de protección avanzada.'
      ]
    }
  ];

  mostrarLogin = false;
  usuario = '';
  password = '';
  cargando = false;
  errorMensaje = '';
  recordarme = false;
  isPasswordVisible = false;
  intentosFallidos = 0;
  bloqueoHasta = 0;
  activeCardIndex = 0;
  visibleCards = 3;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {
    this.updateVisibleCards();
  }

  get isFormValid(): boolean {
    const user = this.usuario.trim();
    const pass = this.password.trim();
    const usuarioValido = /^[a-zA-Z0-9._-]{3,40}$/.test(user);

    return usuarioValido && pass.length >= 8 && !/\s/.test(pass) && !this.estaBloqueado;
  }

  get estaBloqueado(): boolean {
    return Date.now() < this.bloqueoHasta;
  }

  get segundosRestantesBloqueo(): number {
    if (!this.estaBloqueado) {
      return 0;
    }

    return Math.ceil((this.bloqueoHasta - Date.now()) / 1000);
  }

  get maxCardIndex(): number {
    return Math.max(this.infoCards.length - this.visibleCards, 0);
  }

  get trackTransform(): string {
    return `translateX(calc(-${this.activeCardIndex} * (var(--card-width) + var(--card-gap))))`;
  }

  abrirLogin() {
    this.mostrarLogin = true;
    this.errorMensaje = '';
  }

  cerrarLogin() {
    this.mostrarLogin = false;
    this.errorMensaje = '';
  }

  togglePasswordVisibility() {
    this.isPasswordVisible = !this.isPasswordVisible;
  }

  irATarjeta(index: number) {
    this.activeCardIndex = Math.max(0, Math.min(index, this.maxCardIndex));
  }

  tarjetaAnterior() {
    if (this.activeCardIndex > 0) {
      this.activeCardIndex -= 1;
    }
  }

  tarjetaSiguiente() {
    if (this.activeCardIndex < this.maxCardIndex) {
      this.activeCardIndex += 1;
    }
  }

  onTouchStart(event: TouchEvent) {
    this.touchStartX = event.changedTouches[0]?.clientX ?? null;
  }

  onTouchEnd(event: TouchEvent) {
    if (this.touchStartX === null) {
      return;
    }

    const touchEndX = event.changedTouches[0]?.clientX ?? this.touchStartX;
    const deltaX = touchEndX - this.touchStartX;

    if (Math.abs(deltaX) > 40) {
      if (deltaX > 0) {
        this.tarjetaAnterior();
      } else {
        this.tarjetaSiguiente();
      }
    }

    this.touchStartX = null;
  }

  @HostListener('window:resize')
  onResize() {
    this.updateVisibleCards();
  }

  login() {
    const user = this.usuario.trim();
    const pass = this.password.trim();

    if (this.estaBloqueado) {
      this.errorMensaje = `Demasiados intentos fallidos. Intente de nuevo en ${this.segundosRestantesBloqueo}s.`;
      return;
    }

    if (!user || !pass) {
      this.errorMensaje = 'Usuario y contraseña son obligatorios.';
      return;
    }

    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(user)) {
      this.errorMensaje = 'El usuario solo puede contener letras, números, puntos, guiones y guion bajo.';
      return;
    }

    if (pass.length < 8) {
      this.errorMensaje = 'La contraseña debe tener al menos 8 caracteres.';
      return;
    }

    if (/\s/.test(pass)) {
      this.errorMensaje = 'La contraseña no puede contener espacios en blanco.';
      return;
    }

    this.cargando = true;
    this.errorMensaje = '';

    this.authService.login(user, pass, this.recordarme).subscribe({
      next: () => {
        this.cargando = false;
        this.intentosFallidos = 0;
        this.bloqueoHasta = 0;
        this.password = '';
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.cargando = false;
        this.intentosFallidos += 1;

        if (this.intentosFallidos >= this.maxIntentos) {
          this.bloqueoHasta = Date.now() + this.tiempoBloqueoMs;
          this.intentosFallidos = 0;
        }

        this.password = '';
        this.errorMensaje = typeof err === 'string' ? err : 'No se pudo iniciar sesión. Verifique sus credenciales.';
      }
    });
  }

  private updateVisibleCards() {
    if (typeof window === 'undefined') {
      this.visibleCards = 3;
      return;
    }

    const width = window.innerWidth;

    if (width <= 640) {
      this.visibleCards = 1;
    } else if (width <= 960) {
      this.visibleCards = 2;
    } else {
      this.visibleCards = 3;
    }

    this.activeCardIndex = Math.min(this.activeCardIndex, this.maxCardIndex);
  }
}
