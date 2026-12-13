import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { TranslationService } from './translation.service';

@Injectable({ providedIn: 'root' })
export class LocaleGuard implements CanActivate {
  constructor(
    private readonly translation: TranslationService,
    private readonly router: Router
  ) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    const requestedLocale = route.paramMap.get('locale');

    if (requestedLocale && this.translation.availableLocales.includes(requestedLocale)) {
      if (this.translation.getLocale() !== requestedLocale) {
        this.translation.switchLocale(requestedLocale);
      }
      return true;
    }

    const locale = this.translation.getLocale();
    const currentUrl = this.router.parseUrl(state.url);
    const segments = currentUrl.root.children['primary']?.segments.map((segment) => segment.path) ?? [];

    return this.router.createUrlTree([`/${locale}`, ...segments], {
      queryParams: currentUrl.queryParams,
      fragment: currentUrl.fragment ?? undefined,
    });
  }
}
