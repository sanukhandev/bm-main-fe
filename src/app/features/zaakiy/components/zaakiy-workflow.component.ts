import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

let mermaidInitialized = false;
let renderSequence = 0;

@Component({
  selector: 'bm-zaakiy-workflow',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" [attr.aria-label]="title()">
      <h2 class="text-sm font-bold text-slate-900">{{ title() }}</h2>
      @if (svg(); as renderedSvg) {
        <div class="mt-3 overflow-x-auto" role="img" [attr.aria-label]="altText()" [innerHTML]="renderedSvg"></div>
      } @else if (error()) {
        <p class="mt-3 text-sm leading-6 text-slate-700">{{ altText() }}</p>
      } @else {
        <p class="mt-3 text-sm leading-6 text-slate-500">Loading workflow…</p>
      }
      <details class="mt-3 text-xs text-slate-500">
        <summary class="cursor-pointer font-semibold">Read workflow steps</summary>
        <p class="mt-2 leading-5">{{ altText() }}</p>
      </details>
    </section>
  `,
  styles: [`
    :host ::ng-deep svg { max-width: none; height: auto; }
    @media (min-width: 640px) {
      :host ::ng-deep svg { max-width: 100%; }
    }
    :host ::ng-deep .nodeLabel, :host ::ng-deep .edgeLabel { font-family: inherit; }
  `],
})
export class ZaakiyWorkflowComponent {
  readonly title = input.required<string>();
  readonly mermaidSource = input.required<string>({ alias: 'mermaid' });
  readonly altText = input.required<string>();
  readonly svg = signal<SafeHtml | null>(null);
  readonly error = signal(false);

  private readonly sanitizer = inject(DomSanitizer);
  private readonly renderId = `zaakiy-workflow-${++renderSequence}`;
  private requestVersion = 0;

  constructor() {
    effect(() => {
      void this.render(this.mermaidSource());
    });
  }

  private async render(source: string): Promise<void> {
    const requestVersion = ++this.requestVersion;
    this.svg.set(null);
    this.error.set(false);
    if (
      source.length > 6000 ||
      !/^\s*flowchart\s+(TD|TB|LR|RL)\s*$/m.test(source) ||
      /\b(click|classDef|linkStyle|init)\b|%%|<|>/i.test(source)
    ) {
      this.error.set(true);
      return;
    }

    try {
      const { default: mermaid } = await import('mermaid');
      if (!mermaidInitialized) {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          maxTextSize: 6000,
          maxEdges: 40,
          theme: 'neutral',
        });
        mermaidInitialized = true;
      }
      const { svg } = await mermaid.render(`${this.renderId}-${requestVersion}`, source);
      if (requestVersion === this.requestVersion) {
        this.svg.set(this.sanitizer.bypassSecurityTrustHtml(svg));
      }
    } catch {
      if (requestVersion === this.requestVersion) this.error.set(true);
    }
  }
}
