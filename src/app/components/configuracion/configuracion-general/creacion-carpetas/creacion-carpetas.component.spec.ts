import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreacionCarpetasComponent } from './creacion-carpetas.component';

describe('CreacionCarpetasComponent', () => {
  let component: CreacionCarpetasComponent;
  let fixture: ComponentFixture<CreacionCarpetasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreacionCarpetasComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(CreacionCarpetasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
