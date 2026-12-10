import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'bm-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer
      class="py-4 text-center text-xs text-slate-500 font-normal select-none tracking-wide flex flex-wrap items-center justify-center gap-y-1 print:hidden"
    >
      <span class="font-medium text-slate-600">Baithul Madeena Real Estate ERP</span>
      <span class="mx-2 text-slate-300" aria-hidden="true">•</span>
      Created by <span class="font-zaakiy font-semibold text-emerald-800 ml-1">Zv3</span>
      <span class="mx-2 text-slate-300" aria-hidden="true">•</span>
      Powered by <span class="font-zaakiy font-semibold text-emerald-800 ml-1">ZaakiyV3RSE</span>
      <span class="mx-2 text-slate-300" aria-hidden="true">•</span>
      <a
        routerLink="/app/privacy-terms"
        class="text-slate-600 hover:text-emerald-700 transition underline underline-offset-2 select-text cursor-pointer"
      >
        Privacy Policy &amp; Terms
      </a>
      <span class="mx-2 text-slate-300" aria-hidden="true">•</span>
      © 2026 Desertwhales
    </footer>
  `,
})
export class BmFooterComponent {}
