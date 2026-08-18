import { CanActivateFn } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {

  const router = inject(Router);
  const authService = inject(AuthService);

  if (!authService.isTokenValid()) {
    authService.logout();
    return router.createUrlTree(['/']);
  }

  return true;

};
