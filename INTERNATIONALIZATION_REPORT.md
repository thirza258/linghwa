# Internationalization Status

Reviewed on 2026-12-13.

## Locales and dictionaries

The application has locale dictionaries for English (`en`), Simplified Chinese (`zh-CN`), Japanese (`ja`), Hindi (`hi`), Indonesian (`id`), Spanish (`es`), and Russian (`ru`). Each locale contains 14 namespace JSON files. All 98 files parse as valid JSON.

The Angular build publishes dictionaries under `/locales/<locale>/<namespace>.json`. The translation service loads English as a fallback and loads the selected locale, remembers the preference, and updates the document's `lang` attribute.

## Connected UI

The language selector is visible on the landing, sign-in, registration, shared application, examination, and not-found headers. Selecting a language updates translated text without changing the current route.

The translation pipe is connected to the landing page, shared navigation, dashboard, sign-in, and registration screens. The keys used on those screens are present in all seven locales. Missing translated values fall back to English.

## Remaining coverage

Most feature pages, including lessons, courses, grammar, exams, dictionary, and settings, still contain hard-coded English text. Their page-specific copy needs translation keys and localized values before those routes can fully change language. Dictionary text in these less-used namespaces also needs a separate quality review.
