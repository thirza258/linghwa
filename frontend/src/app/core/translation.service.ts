import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

const LOCALES_DIR = '/locales';

@Injectable({ providedIn: 'root' })
export class TranslationService {
  currentLocale = 'en';

  translations: any = {
    en: {},
    'zh-CN': {},
    ja: {},
    hi: {},
    id: {},
    es: {},
    ru: {},
  };

  availableLocales = ['en', 'zh-CN', 'ja', 'hi', 'id', 'es', 'ru'];

  constructor(private http: HttpClient) {
    this.loadTranslations('en');
  }

  loadTranslations(locale: string) {
    this.http.get(`${LOCALES_DIR}/${locale}.json`).subscribe(
      (dict: any) => {
        this.translations[locale] = dict;
      },
      (err) => {
        console.error(`Failed to load translations for locale: ${locale}`, err);
      }
    );
  }

  switchLocale(locale: string) {
    this.currentLocale = locale;
  }

  getLocale() {
    return this.currentLocale;
  }

  get(key: string, replacements?: { [key: string]: string }): string {
    const locale = this.currentLocale;
    const dict = this.translations[locale];
    if (!dict) return key;

    let value = dict[key] || key;

    if (replacements && typeof value === 'string') {
      value = value.replace(/{{(\w+)(?:\.(\w+))?}}/g, (match, p1, p2) => {
        const placeholder = p1;
        const nested = p2 ? `${placeholder}.${p2}` : placeholder;
        return replacements[nested] || match;
      });
    }

    return value;
  }

  t(key: string, replacements?: { [key: string]: string }): string {
    let result = this.get(key, replacements);
    if (result === key) {
      for (const ns of ['common', 'navigation', 'home', 'dashboard', 'authentication', 'forms', 'validation', 'notifications', 'errors', 'footer', 'legal', 'documentation', 'blog', 'seo']) {
        result = this.get(`${ns}.${key}`, replacements);
        if (result !== key) break;
      }
    }
    return result;
  }

  private applyLocaleDirection(locale: string) {
    const html = document.documentElement;
    html.setAttribute('dir', 'ltr');
    html.setAttribute('lang', locale);
  }
}