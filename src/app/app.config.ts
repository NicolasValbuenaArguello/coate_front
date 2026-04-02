import { ApplicationConfig } from '@angular/core';
import { inject } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { AuthService } from './services/auth.service';
import { environment } from '../environments/environment';

export const appConfig: ApplicationConfig = {

  providers: [

    provideRouter(routes),

    provideHttpClient(
      withInterceptors([
        (req, next) => {

          const authService = inject(AuthService);
          const token = authService.getToken();
          const loginUrl = `${environment.api.authBaseUrl}/login`;

          if (token && req.url !== loginUrl) {

            req = req.clone({
              setHeaders: {
                Authorization: `Bearer ${token}`
              }
            });

          }

          return next(req);

        }
      ])
    )

  ]

};