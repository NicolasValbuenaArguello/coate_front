import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-placeholder-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="placeholder-page">
      <h1>{{ title }}</h1>
      <p>{{ description }}</p>
      <p class="path">Ruta activa: {{ path }}</p>
    </section>
  `,
  styles: [`
    .placeholder-page {
      padding: 24px;
    }

    .path {
      color: #666;
      font-size: 14px;
    }
  `]
})
export class PlaceholderPageComponent {
  private readonly route = inject(ActivatedRoute);

  readonly title = this.route.snapshot.data['title'] || 'Modulo en construccion';
  readonly description = this.route.snapshot.data['description'] || 'Pantalla creada temporalmente para validar navegacion.';
  readonly path = this.route.snapshot.routeConfig?.path || '';
}
