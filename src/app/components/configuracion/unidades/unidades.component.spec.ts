import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { UnidadesComponent } from './unidades.component';
import { UnidadesService } from '../../../services/unidades.service';

describe('UnidadesComponent', () => {
  let component: UnidadesComponent;
  let fixture: ComponentFixture<UnidadesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnidadesComponent],
      providers: [
        {
          provide: UnidadesService,
          useValue: {
            getUnidades: () => of([])
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UnidadesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
