import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { TranslationService } from './translation.service';

const OPEN_GRAPH_LOCALES: Record<string, string> = {
  en: 'en_US',
  'zh-CN': 'zh_CN',
  ja: 'ja_JP',
  hi: 'hi_IN',
  id: 'id_ID',
  es: 'es_ES',
  ru: 'ru_RU',
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly translation = inject(TranslationService);
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.update());
    this.translation.localeChanged.subscribe(() => this.update());
    this.translation.translationsLoaded.subscribe((locale) => {
      if (locale === this.translation.getLocale()) this.update();
    });
    this.update();
  }

  private update(): void {
    const locale = this.translation.getLocale();
    const tree = this.router.parseUrl(this.router.url);
    const allSegments = tree.root.children['primary']?.segments.map((segment) => segment.path) ?? [];
    const pageSegments = this.translation.availableLocales.includes(allSegments[0])
      ? allSegments.slice(1)
      : allSegments;
    const page = pageSegments[0] ?? '';
    const seoKey = ['login', 'register', 'courses', 'dashboard'].includes(page) ? page : '';
    const titleKey = seoKey ? `${seoKey}_title` : 'title';
    const descriptionKey = seoKey ? `${seoKey}_description` : 'description';
    const title = this.translation.get(`seo.${titleKey}`);
    const description = this.translation.get(`seo.${descriptionKey}`);
    const origin = this.document.location?.origin || 'https://linghwa.nevatal.id';
    const localizedPath = pageSegments.map((segment) => encodeURIComponent(segment)).join('/');
    const canonical = `${origin}/${locale}${localizedPath ? `/${localizedPath}` : '/'}`;
    const indexable = pageSegments.length === 0 || page === 'login' || page === 'register';

    this.document.documentElement.setAttribute('lang', locale);
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: indexable ? 'index,follow' : 'noindex,follow' });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.meta.updateTag({ property: 'og:locale', content: OPEN_GRAPH_LOCALES[locale] ?? locale });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.setCanonical(canonical);
    this.setLanguageAlternates(origin, localizedPath);
  }

  private setCanonical(href: string): void {
    let canonical = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = href;
  }

  private setLanguageAlternates(origin: string, path: string): void {
    this.document.head
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((link) => link.remove());

    for (const locale of this.translation.availableLocales) {
      const alternate = this.document.createElement('link');
      alternate.rel = 'alternate';
      alternate.hreflang = locale;
      alternate.href = `${origin}/${locale}${path ? `/${path}` : '/'}`;
      this.document.head.appendChild(alternate);
    }

    const defaultAlternate = this.document.createElement('link');
    defaultAlternate.rel = 'alternate';
    defaultAlternate.hreflang = 'x-default';
    defaultAlternate.href = `${origin}/en${path ? `/${path}` : '/'}`;
    this.document.head.appendChild(defaultAlternate);

    this.document.head
      .querySelectorAll('meta[property="og:locale:alternate"]')
      .forEach((tag) => tag.remove());
    for (const locale of this.translation.availableLocales) {
      if (locale === this.translation.getLocale()) continue;
      this.meta.addTag({
        property: 'og:locale:alternate',
        content: OPEN_GRAPH_LOCALES[locale] ?? locale,
      });
    }
  }
}
