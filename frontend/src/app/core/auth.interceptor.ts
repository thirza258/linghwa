import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { errorMessage } from './api.service';
import { ToastService } from './toast.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toasts = inject(ToastService);
  let token: string | null = null;
  try {
    token = localStorage.getItem('mandarin_academy_token');
  } catch {
    token = null;
  }
  const request = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.includes('/auth/login') && !req.url.includes('/auth/register')) {
        auth.expireSession();
        toasts.error('Your session has expired. Please sign in again.');
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      } else if (error.status === 403) {
        toasts.error(errorMessage(error));
      } else if (error.status >= 500) {
        toasts.error('The server hit an error. Please try again.');
      }
      return throwError(() => error);
    })
  );
};