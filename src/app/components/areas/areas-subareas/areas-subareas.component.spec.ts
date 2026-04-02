import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AreasSubareasComponent } from './areas-subareas.component';

describe('AreasSubareasComponent', () => {
  let component: AreasSubareasComponent;
  let fixture: ComponentFixture<AreasSubareasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AreasSubareasComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AreasSubareasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
