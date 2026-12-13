import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of, Subject } from 'rxjs';
import { catchError } from 'rxjs/operators';

const LOCALES_DIR = '/locales';
const LOCALE_STORAGE_KEY = 'mandarin_academy_locale';
const NAMESPACES = [
  'common',
  'navigation',
  'home',
  'dashboard',
  'authentication',
  'forms',
  'validation',
  'notifications',
  'errors',
  'footer',
  'legal',
  'documentation',
  'blog',
  'seo',
];

type NamespaceDictionary = Record<string, Record<string, string>>;

@Injectable({ providedIn: 'root' })
export class TranslationService {
  currentLocale = 'en';

  readonly localeChanged = new Subject<string>();
  readonly translationsLoaded = new Subject<string>();

  translations: Record<string, NamespaceDictionary> = {};
  readonly availableLocales = ['en', 'zh-CN', 'ja', 'hi', 'id', 'es', 'ru'];
  private readonly loadedLocales = new Set<string>();

  constructor(private readonly http: HttpClient) {
    const storedLocale = typeof localStorage === 'undefined'
      ? null
      : localStorage.getItem(LOCALE_STORAGE_KEY);
    if (storedLocale && this.availableLocales.includes(storedLocale)) {
      this.currentLocale = storedLocale;
    }
    this.applyLocaleDirection(this.currentLocale);
    this.loadTranslations('en');
    if (this.currentLocale !== 'en') this.loadTranslations(this.currentLocale);
  }

  loadTranslations(locale: string): void {
    if (!this.availableLocales.includes(locale) || this.loadedLocales.has(locale)) return;

    const requests = NAMESPACES.map((namespace) =>
      this.http.get<Record<string, string>>(`${LOCALES_DIR}/${locale}/${namespace}.json`).pipe(
        catchError((error) => {
          console.error(`Failed to load ${namespace} translations for locale: ${locale}`, error);
          return of({});
        })
      )
    );

    forkJoin(requests).subscribe((files) => {
      this.translations[locale] = Object.fromEntries(
        NAMESPACES.map((namespace, index) => [namespace, files[index]])
      );
      this.loadedLocales.add(locale);
      this.translationsLoaded.next(locale);
    });
  }

  switchLocale(locale: string): void {
    if (!this.availableLocales.includes(locale)) return;

    this.currentLocale = locale;
    this.loadTranslations(locale);
    this.applyLocaleDirection(locale);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
    this.localeChanged.next(locale);
  }

  getLocale(): string {
    return this.currentLocale;
  }

  get(key: string, replacements?: Record<string, string>): string {
    const localized = this.lookup(this.translations[this.currentLocale], key);
    const value = localized ?? this.lookup(this.translations['en'], key);
    if (value === undefined) return key;

    if (replacements) {
      return value.replace(/{{(\w+)(?:\.(\w+))?}}/g, (match, first, second) => {
        const name = second ? `${first}.${second}` : first;
        return replacements[name] ?? replacements[first] ?? match;
      });
    }
    return value;
  }

  private lookup(dictionaries: NamespaceDictionary | undefined, key: string): string | undefined {
    if (!dictionaries) return undefined;
    const [namespace, ...path] = key.split('.');
    if (path.length > 0) {
      return dictionaries[namespace]?.[path.join('.')];
    }
    for (const dictionary of Object.values(dictionaries)) {
      const value = dictionary?.[key];
      if (value !== undefined) return value;
    }
    return undefined;
  }

  t(key: string, replacements?: Record<string, string>): string {
    return this.get(key, replacements);
  }

  private applyLocaleDirection(locale: string): void {
    const html = document.documentElement;
    html.setAttribute('dir', 'ltr');
    html.setAttribute('lang', locale);
  }
}
