import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-language-selector',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="language-selector" (click)="toggle()" role="button" aria-label="Select language">
      <span>{{ selectedLocale }}</span>
      <span class="selector-arrow">▼</span>
    </div>

    @if (isOpen; as open) {
      <div class="language-dropdown" role="listbox">
        @for (locale of availableLocales; track locale) {
          <div
            class="language-option"
            role="option"
            [attr.aria-selected]="selectedLocale === locale.name"
            (click)="selectLocale(locale.name)"
          >
            <span class="language-native">{{ locale.nativeName }}</span>
            <span class="language-english">{{ locale.name }}</span>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .language-selector {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border: 1px solid var(--line);
        border-radius: 20px;
        background: var(--surface);
        color: var(--ink);
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        cursor: pointer;
        transition: border-color 0.2s;
        height: 28px;
      }
      .language-selector:hover {
        border-color: var(--red);
      }
      .language-selector:focus-visible {
        outline: 2px solid var(--red);
        outline-offset: 2px;
      }
      .selector-arrow {
        transition: transform 0.2s;
        margin-left: 4px;
        font-size: 8px;
      }
      .language-dropdown {
        position: absolute;
        top: 100%;
        left: 0;
        margin-top: 8px;
        min-width: 180px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--surface);
        padding: 8px 0;
        box-shadow: var(--shadow);
        z-index: 100;
        font-size: 11px;
        list-style: none;
        margin: 0;
      }
      .language-option {
        padding: 6px 14px;
        color: var(--ink);
        cursor: pointer;
        transition: background 0.15s;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .language-option:hover,
      .language-option[aria-selected="true"] {
        background: var(--red-soft);
        color: var(--red);
      }
      .language-native {
        font-weight: 600;
        color: var(--ink);
        min-width: 80px;
      }
      .language-english {
        color: var(--ink-soft);
        font-size: 9px;
        text-transform: none;
      }
    `,
  ],
})
export class LanguageSelectorComponent implements OnInit {
  private router = inject(Router);
  isOpen = false;
  selectedLocale = 'en';
  availableLocales = [
    { name: 'English', nativeName: 'English' },
    { name: '简体中文', nativeName: '简体中文' },
    { name: '日本語', nativeName: '日本語' },
    { name: 'हिन्दी', nativeName: 'हिन्दी' },
    { name: 'Bahasa Indonesia', nativeName: 'Bahasa Indonesia' },
    { name: 'Español', nativeName: 'Español' },
    { name: 'Русский', nativeName: 'Русский' },
  ];

  ngOnInit(): void {
    const currentUrl: string = this.router.url;
    const startSegment = currentUrl.startsWith('/') ? currentUrl.slice(1) : currentUrl;
    const segments = startSegment.split('/').filter(
      (s: string) => s.length > 0
    );
    if (segments.length > 0) {
      this.selectedLocale = segments[0];
    }
  }

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  selectLocale(locale: string): void {
    this.selectedLocale = locale;
    this.isOpen = false;
    const currentUrl: string = this.router.url;
    const startSegment = currentUrl.startsWith('/') ? currentUrl.slice(1) : currentUrl;
    const segments = startSegment.split('/').filter(
      (s: string) => s.length > 0
    );
    const remainingPath = segments.length > 1 ? segments.slice(1).join('/') : '';
    this.router.navigate([`/${locale}`, remainingPath]);
  }
}