import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ConfiguracionGeneralComponent } from './configuracion-general.component';

describe('ConfiguracionGeneralComponent', () => {
  let component: ConfiguracionGeneralComponent;
  let fixture: ComponentFixture<ConfiguracionGeneralComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfiguracionGeneralComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(ConfiguracionGeneralComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
