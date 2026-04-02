import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

interface ConfiguracionItem {
  label: string;
  route: string;
  description: string;
  icon: string;
}

@Component({
  selector: 'app-configuracion-general',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './configuracion-general.component.html',
  styleUrls: ['./configuracion-general.component.css']
})
export class ConfiguracionGeneralComponent {
  readonly items: ConfiguracionItem[] = [
    {
      label: 'Areas y Subareas',
      route: '/configuracion/general/areas-subareas',
      description: 'Administre la estructura funcional de areas y subareas.',
      icon: '🧩'
    },
    {
      label: 'Unidades',
      route: '/configuracion/general/unidades',
      description: 'Gestione las unidades disponibles en la configuracion central.',
      icon: '🏛️'
    },
    {
      label: 'Creacion de Carpetas',
      route: '/configuracion/general/creacion-carpetas',
      description: 'Centralice la creacion de carpetas y su futura administracion.',
      icon: '🗂️'
    }
  ];
}
