import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router } from '@angular/router';
import { TranslationService } from './translation.service';

@Injectable({ providedIn: 'root' })
export class LocaleGuard implements CanActivate {
  constructor(
    public translation: TranslationService,
    private router: Router
  ) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const url = route.url ? route.url.map((u) => u.path).filter((p) => p).join('/') : '';
    const localePart = url.split('/')[0];
    const supportedLocales = this.translation.availableLocales;

    // If URL doesn't start with a supported locale, redirect to default
    if (!supportedLocales.includes(localePart as any)) {
      const currentPath = url.replace(/^\/|\/$/g, '') || '/';
      this.router.navigate(['/en', currentPath]);
      return false;
    }

    // Update locale from URL if it changed
    const urlLocale = localePart as string;
    if (urlLocale && this.translation.currentLocale !== urlLocale) {
      this.translation.switchLocale(urlLocale);
    }

    return true;
  }
}