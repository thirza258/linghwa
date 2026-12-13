import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslationService } from '../core/translation.service';
import { TranslatePipe } from './translate.pipe';

interface LocaleOption {
  code: string;
  shortName: string;
  nativeName: string;
  englishName: string;
}

@Component({
  selector: 'app-language-selector',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  template: `
    <div class="language-picker">
      <button
        class="language-selector"
        type="button"
        [attr.aria-label]="'common.language' | translate"
        aria-haspopup="listbox"
        [attr.aria-expanded]="isOpen"
        [title]="selectedLocale.nativeName"
        (click)="toggle()"
      >
        <span>{{ selectedLocale.shortName }}</span>
        <span class="selector-arrow" aria-hidden="true">▼</span>
      </button>

      @if (isOpen) {
        <div class="language-dropdown" role="listbox" [attr.aria-label]="'common.language' | translate">
          @for (locale of availableLocales; track locale.code) {
            <button
              class="language-option"
              type="button"
              role="option"
              [attr.aria-selected]="selectedLocaleCode === locale.code"
              (click)="selectLocale(locale.code)"
            >
              <span class="language-native">{{ locale.nativeName }}</span>
              <span class="language-english">{{ locale.englishName }}</span>
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host { display: inline-flex; position: relative; }
      .language-picker { position: relative; }
      .language-selector {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-width: 54px;
        height: 34px;
        padding: 0 10px;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: var(--surface);
        color: var(--ink);
        font: inherit;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        cursor: pointer;
        transition: border-color 0.2s;
      }
      .language-selector:hover { border-color: var(--red); }
      .language-selector:focus-visible,
      .language-option:focus-visible {
        outline: 2px solid var(--red);
        outline-offset: 2px;
      }
      .selector-arrow { margin-left: 2px; font-size: 8px; }
      .language-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        min-width: 190px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--surface);
        padding: 6px 0;
        box-shadow: var(--shadow);
        z-index: 100;
      }
      .language-option {
        width: 100%;
        padding: 8px 12px;
        border: 0;
        background: transparent;
        color: var(--ink);
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 10px;
        text-align: left;
      }
      .language-option:hover,
      .language-option[aria-selected="true"] { background: var(--red-soft); }
      .language-native { min-width: 92px; font-size: 12px; font-weight: 600; }
      .language-english { color: var(--ink-soft); font-size: 10px; }
    `,
  ],
})
export class LanguageSelectorComponent {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly translation = inject(TranslationService);
  private readonly router = inject(Router);

  isOpen = false;
  selectedLocaleCode = this.translation.getLocale();

  readonly availableLocales: LocaleOption[] = [
    { code: 'en', shortName: 'EN', nativeName: 'English', englishName: 'English' },
    { code: 'zh-CN', shortName: '中文', nativeName: '简体中文', englishName: 'Chinese (Simplified)' },
    { code: 'ja', shortName: '日本語', nativeName: '日本語', englishName: 'Japanese' },
    { code: 'hi', shortName: 'हिं', nativeName: 'हिन्दी', englishName: 'Hindi' },
    { code: 'id', shortName: 'ID', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian' },
    { code: 'es', shortName: 'ES', nativeName: 'Español', englishName: 'Spanish' },
    { code: 'ru', shortName: 'RU', nativeName: 'Русский', englishName: 'Russian' },
  ];

  get selectedLocale(): LocaleOption {
    return this.availableLocales.find((locale) => locale.code === this.selectedLocaleCode)
      ?? this.availableLocales[0];
  }

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  selectLocale(localeCode: string): void {
    if (!this.translation.availableLocales.includes(localeCode)) return;

    const currentUrl = this.router.parseUrl(this.router.url);
    const segments = currentUrl.root.children['primary']?.segments.map((segment) => segment.path) ?? [];
    const path = this.translation.availableLocales.includes(segments[0]) ? segments.slice(1) : segments;
    const localizedUrl = this.router.createUrlTree([`/${localeCode}`, ...path], {
      queryParams: currentUrl.queryParams,
      fragment: currentUrl.fragment ?? undefined,
    });

    this.translation.switchLocale(localeCode);
    this.selectedLocaleCode = localeCode;
    this.isOpen = false;
    void this.router.navigateByUrl(localizedUrl);
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.isOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    this.isOpen = false;
  }
}
