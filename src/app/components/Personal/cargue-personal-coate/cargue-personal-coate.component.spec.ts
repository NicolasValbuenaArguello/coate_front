import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { PermisoService } from '../../../services/permiso.service';
import { PersonalNovedadesService } from '../../../services/personal-novedades.service';
import { CarguePersonalCoateComponent } from './cargue-personal-coate.component';

describe('CarguePersonalCoateComponent', () => {
  let component: CarguePersonalCoateComponent;
  let fixture: ComponentFixture<CarguePersonalCoateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarguePersonalCoateComponent],
      providers: [
        {
          provide: PermisoService,
          useValue: {
            cargar: () => undefined,
            puedeCrear: () => true,
            puedeVer: () => true
          }
        },
        {
          provide: PersonalNovedadesService,
          useValue: {
            getGrados: () => of([]),
            getUnidades: () => of([]),
            getCursosCombate: () => of([]),
            getPersonalNovedades: () => of([]),
            crearPersonalNovedad: () => of({}),
            crearGrado: () => of({}),
            crearUnidad: () => of({}),
            crearCursoCombate: () => of({})
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CarguePersonalCoateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
