import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  imports: [CommonModule, RouterModule],
  styleUrls: ['./menu.component.css']
})
export class MenuComponent {
  showNosotrosModal = false;

  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  get isAuthenticated(): boolean {
    return !!this.authService.getToken();
  }

  abrirNosotros() {
    this.showNosotrosModal = true;
  }

  cerrarNosotros() {
    this.showNosotrosModal = false;
  }

  logout() {
    this.authService.logout();
    this.showNosotrosModal = false;
    this.router.navigate(['']);
  }
}
