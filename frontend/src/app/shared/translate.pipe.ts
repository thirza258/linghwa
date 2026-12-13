import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslationService } from '../core/translation.service';

@Pipe({
  name: 'translate',
  standalone: true,
  pure: false,
})
export class TranslatePipe implements PipeTransform {
  private readonly translation = inject(TranslationService);

  transform(key: string, replacements?: Record<string, string>): string {
    return this.translation.t(key, replacements);
  }
}
