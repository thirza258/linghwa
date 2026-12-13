import { APP_INITIALIZER, Type } from '@angular/core';
import { TranslationService } from './core/translation.service';
import { Router } from '@angular/router';

export function translationServiceFactory(
  translation: TranslationService,
  router: Router
): () => Promise<void> {
  return () => {
    // Extract locale from URL path (first segment)
    // e.g., /en/dashboard -> locale is 'en'
    //      /dashboard -> no locale, default to 'en'
    const url = router.url || '/';
    const startSegment = url.startsWith('/') ? url.slice(1) : url;
    const segments = startSegment.split('/').filter((s) => s.length > 0);
    const urlLocale = segments[0] as 'en' | 'zh-CN' | 'ja' | 'hi' | 'id' | 'es' | 'ru' | undefined;

    // Set the locale if it's a supported one, otherwise default to 'en'
    if (urlLocale && translation.availableLocales.includes(urlLocale)) {
      translation.switchLocale(urlLocale);
      return Promise.resolve();
    } else {
      // Default to English, redirect if current locale is not en
      if (translation.currentLocale !== 'en') {
        router.navigate(['/en', ...segments]);
      }
      translation.currentLocale = 'en';
      return Promise.resolve();
    }
  }
}

export const translationInitializerProvider = {
  provide: APP_INITIALIZER,
  useFactory: translationServiceFactory,
  multi: true,
  deps: [TranslationService, Router],
};