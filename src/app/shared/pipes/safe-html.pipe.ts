import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ensureKatexStyles } from '../../core/utils/katex-loader';

@Pipe({
  name: 'safeHtml',
  standalone: true,
})
export class SafeHtmlPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(value: string | null | undefined): SafeHtml {
    if (value && value.includes('katex')) {
      ensureKatexStyles();
    }
    return this.sanitizer.bypassSecurityTrustHtml(value ?? '');
  }
}
