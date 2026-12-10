import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import {
  ZaakiyApiService,
  ZaakiyConversationContext,
  ZaakiyFeedback,
  ZaakiyHistoryItem,
  ZaakiyNavigationAction,
  ZaakiyThreadSummary,
} from '../../core/api/zaakiy-api.service';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';

import { ZaakiyHeaderComponent } from './components/zaakiy-header.component';
import { ZaakiyEmptyStateComponent } from './components/zaakiy-empty-state.component';
import {
  ZaakiyMessageComponent,
  ZaakiyMessageModel,
  ZaakiyProposalUiState,
} from './components/zaakiy-message.component';
import { ZaakiyComposerComponent } from './components/zaakiy-composer.component';
import { ZaakiyThreadSidebarComponent } from './components/zaakiy-thread-sidebar.component';

@Component({
  selector: 'bm-zaakiy',
  standalone: true,
  imports: [
    CommonModule,
    ZaakiyHeaderComponent,
    ZaakiyEmptyStateComponent,
    ZaakiyMessageComponent,
    ZaakiyComposerComponent,
    ZaakiyThreadSidebarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="w-full h-[calc(100dvh-10.5rem)] min-h-[520px] flex flex-col bg-white rounded-2xl border border-slate-200/80 overflow-hidden select-text">
      <!-- Screen-reader live status region (start/finish only) -->
      <div class="sr-only" aria-live="polite" aria-atomic="true">
        {{ liveStatus() }}
      </div>

      <!-- Minimal Top Bar -->
      <bm-zaakiy-header
        [activeBranch]="activeBranch()"
        [isStreaming]="loading()"
        [hasMessages]="messages().length > 0"
        [historyOpen]="historyOpen()"
        [threadCount]="threads().length"
        [canProposeActions]="canProposeActions()"
        (onReset)="resetChat()"
        (onToggleHistory)="toggleHistory()"
      />

      <div class="flex-1 flex flex-col sm:flex-row min-h-0 relative bg-white">
        <!-- Collapsible Left History Rail -->
        <bm-zaakiy-thread-sidebar
          [open]="historyOpen()"
          [loading]="threadsLoading()"
          [threads]="threads()"
          [activeThreadId]="activeThreadId()"
          (onSelectThread)="selectThread($event)"
          (onDeleteThread)="deleteThread($event)"
          (onNewChat)="resetChat()"
          (onClose)="historyOpen.set(false)"
        />

        <!-- Centered Chat Column -->
        <div class="flex-1 flex flex-col min-h-0 min-w-0 bg-white relative">
          <div
            #scrollContainer
            (scroll)="onScroll()"
            class="flex-1 overflow-y-auto px-4 sm:px-8 py-6"
          >
            @if (messages().length === 0) {
              <bm-zaakiy-empty-state (onSelectPrompt)="ask($event)" />
            } @else {
              <div class="max-w-3xl mx-auto space-y-8 pb-4">
                @for (message of messages(); track message.id ?? message.localId ?? $index) {
                  <bm-zaakiy-message
                    [message]="message"
                    [isLoading]="loading()"
                    [isLast]="$last"
                    [proposalStates]="proposalStates()"
                    (onSelectPrompt)="ask($event)"
                    (onNavigate)="navigate($event)"
                    (onConfirmProposal)="confirmProposal($event)"
                    (onRejectProposal)="rejectProposal($event)"
                    (onFeedback)="submitFeedback($event)"
                  />
                }
              </div>
            }
          </div>

          <!-- Jump to latest floating button -->
          @if (!isNearBottom() && messages().length > 0) {
            <div class="pointer-events-none absolute inset-x-0 bottom-28 flex justify-center z-10 px-4">
              <button
                type="button"
                (click)="jumpToLatest()"
                class="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-emerald-700 text-white text-xs font-medium shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 transition cursor-pointer"
              >
                <span>↓ Jump to latest</span>
              </button>
            </div>
          }

          <!-- Error Banner with Retry -->
          @if (error()) {
            <div class="max-w-3xl mx-auto w-full px-4 sm:px-8 mb-2">
              <div
                role="alert"
                class="rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs px-4 py-2.5 flex items-center justify-between gap-3"
              >
                <span class="min-w-0">{{ error() }}</span>
                <div class="flex items-center gap-2 shrink-0">
                  @if (lastPrompt() && !loading()) {
                    <button
                      type="button"
                      (click)="retryLastPrompt()"
                      class="px-2.5 py-1 rounded-full bg-rose-700 hover:bg-rose-800 text-white font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 transition cursor-pointer"
                    >
                      Retry
                    </button>
                  }
                  <button
                    type="button"
                    (click)="error.set(null)"
                    class="text-rose-700 hover:text-rose-950 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 rounded px-1.5 py-1 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          }

          <!-- Bottom Composer -->
          <div class="px-4 sm:px-8 pb-4 pt-2 bg-gradient-to-t from-white via-white to-transparent shrink-0">
            <div class="max-w-3xl mx-auto">
              <bm-zaakiy-composer
                [(draft)]="draft"
                [isLoading]="loading()"
                (onSend)="send()"
                (onStop)="stopStreaming()"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [],
})
export class ZaakiyComponent implements OnInit, OnDestroy {
  private zaakiy = inject(ZaakiyApiService);
  private auth = inject(AuthService);
  private branchContext = inject(BranchContextService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmService = inject(BmConfirmService);
  private toast = inject(BmToastService);

  private stream?: Subscription;
  private branchSubscription: Subscription;
  private queryParamsSubscription?: Subscription;
  private scrollRafId: number | null = null;
  private localSeq = 0;

  conversationContext = signal<ZaakiyConversationContext | null>(null);
  activeThreadId = signal<string | null>(null);
  threads = signal<ZaakiyThreadSummary[]>([]);
  threadsLoading = signal(false);
  historyOpen = signal(false);
  proposalStates = signal<Record<string, ZaakiyProposalUiState>>({});
  isNearBottom = signal(true);
  liveStatus = signal('');
  lastPrompt = signal<string | null>(null);

  draft = '';
  loading = signal(false);
  error = signal<string | null>(null);
  messages = signal<ZaakiyMessageModel[]>([]);

  readonly activeBranch = this.branchContext.activeBranch;
  readonly canProposeActions = computed(
    () =>
      this.auth.hasPermission('maintenance.manage') ||
      this.auth.hasPermission('customers.manage') ||
      this.auth.hasPermission('accounts.post') ||
      this.auth.hasPermission('agreements.manage'),
  );

  @ViewChild('scrollContainer') private scrollContainer?: ElementRef<HTMLElement>;

  constructor() {
    this.branchSubscription = this.branchContext.branchChanged$.subscribe(() => {
      this.resetChat();
      void this.refreshThreads();
    });
  }

  ngOnInit(): void {
    void this.refreshThreads();
    this.queryParamsSubscription = this.route.queryParams.subscribe((params) => {
      const initialQuery = params['q'];
      if (initialQuery && typeof initialQuery === 'string' && initialQuery.trim()) {
        const prompt = initialQuery.trim();
        void this.router.navigate([], {
          queryParams: { q: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        this.ask(prompt);
      }
    });
  }

  toggleHistory(): void {
    const next = !this.historyOpen();
    this.historyOpen.set(next);
    if (next) {
      void this.refreshThreads();
    }
  }

  onScroll(): void {
    const el = this.scrollContainer?.nativeElement;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.isNearBottom.set(distanceFromBottom <= 80);
  }

  jumpToLatest(): void {
    this.isNearBottom.set(true);
    this.scheduleScrollToBottom(true);
  }

  async refreshThreads(): Promise<void> {
    if (!this.branchContext.activeBranchId()) {
      this.threads.set([]);
      return;
    }
    this.threadsLoading.set(true);
    try {
      this.threads.set(await this.zaakiy.listThreads());
    } catch (err) {
      this.toast.error((err as Error).message || 'Unable to load conversation history.');
    } finally {
      this.threadsLoading.set(false);
    }
  }

  async selectThread(uuid: string): Promise<void> {
    if (this.loading()) return;
    this.error.set(null);
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      this.historyOpen.set(false);
    }
    try {
      const detail = await this.zaakiy.getThread(uuid);
      this.activeThreadId.set(detail.uuid);
      this.proposalStates.set({});
      this.lastPrompt.set(null);
      this.messages.set(
        detail.messages.map((msg) => ({
          id: msg.id,
          localId: this.nextLocalId(),
          role: msg.role,
          text: msg.text,
          voiceText: msg.voice_text ?? null,
          blocks: msg.blocks,
          actions: msg.actions,
          feedback: msg.feedback ?? null,
        })),
      );
      this.isNearBottom.set(true);
      this.scheduleScrollToBottom(true);
    } catch (err) {
      this.error.set((err as Error).message || 'Unable to load conversation.');
    }
  }

  async deleteThread(uuid: string): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: 'Delete conversation',
      message: 'This conversation will be permanently removed from your history.',
      confirmLabel: 'Delete',
      isDanger: true,
    });
    if (!confirmed) return;

    try {
      await this.zaakiy.deleteThread(uuid);
      this.threads.update((items) => items.filter((item) => item.uuid !== uuid));
      if (this.activeThreadId() === uuid) {
        this.resetChat();
      }
      this.toast.success('Conversation deleted');
    } catch (err) {
      this.error.set((err as Error).message || 'Unable to delete conversation.');
    }
  }

  ask(prompt: string): void {
    this.draft = prompt;
    this.send();
  }

  send(): void {
    const message = this.draft.trim();
    if (!message || this.loading()) return;

    const history = this.messages().map(({ role, text }): ZaakiyHistoryItem => ({ role, text }));
    this.draft = '';
    this.lastPrompt.set(message);

    this.messages.update((items) => [
      ...items,
      { localId: this.nextLocalId(), role: 'user', text: message, blocks: [] },
      {
        localId: this.nextLocalId(),
        role: 'model',
        text: '',
        blocks: [],
        actions: [],
        statusLabel: 'Analyzing branch data...',
      },
    ]);

    this.startStream(message, history);
  }

  retryLastPrompt(): void {
    const prompt = this.lastPrompt();
    if (!prompt || this.loading()) return;

    const current = this.messages();
    const withoutTrailingAssistant =
      current.length > 0 && current[current.length - 1].role === 'model'
        ? current.slice(0, -1)
        : current;

    // Exclude the trailing user message (which matches the prompt being retried) from history
    const historySource =
      withoutTrailingAssistant.length > 0 &&
      withoutTrailingAssistant[withoutTrailingAssistant.length - 1].role === 'user'
        ? withoutTrailingAssistant.slice(0, -1)
        : withoutTrailingAssistant;

    const history = historySource.map(({ role, text }): ZaakiyHistoryItem => ({ role, text }));

    this.messages.set([
      ...withoutTrailingAssistant,
      {
        localId: this.nextLocalId(),
        role: 'model',
        text: '',
        blocks: [],
        actions: [],
        statusLabel: 'Analyzing branch data...',
      },
    ]);

    this.startStream(prompt, history);
  }

  async confirmProposal(event: { proposalId: string; overrides: Record<string, unknown> }): Promise<void> {
    this.proposalStates.update((states) => ({
      ...states,
      [event.proposalId]: { ...states[event.proposalId], submitting: true, error: null },
    }));
    try {
      const result = await this.zaakiy.confirmAction(event.proposalId, event.overrides);
      this.proposalStates.update((states) => ({
        ...states,
        [event.proposalId]: {
          submitting: false,
          error: null,
          status: 'executed',
          result_label: result.label,
          result_route: result.route,
        },
      }));
    } catch (err) {
      this.proposalStates.update((states) => ({
        ...states,
        [event.proposalId]: {
          ...states[event.proposalId],
          submitting: false,
          error: (err as Error).message || 'Unable to execute this proposal.',
        },
      }));
    }
  }

  async rejectProposal(proposalId: string): Promise<void> {
    this.proposalStates.update((states) => ({
      ...states,
      [proposalId]: { ...states[proposalId], submitting: true, error: null },
    }));
    try {
      await this.zaakiy.rejectAction(proposalId);
      this.proposalStates.update((states) => ({
        ...states,
        [proposalId]: { submitting: false, error: null, status: 'rejected' },
      }));
    } catch (err) {
      this.proposalStates.update((states) => ({
        ...states,
        [proposalId]: {
          ...states[proposalId],
          submitting: false,
          error: (err as Error).message || 'Unable to reject this proposal.',
        },
      }));
    }
  }

  async submitFeedback(event: { messageId: number; feedback: ZaakiyFeedback }): Promise<void> {
    try {
      const saved = await this.zaakiy.submitFeedback(event.messageId, event.feedback);
      this.messages.update((items) =>
        items.map((item) => (item.id === saved.id ? { ...item, feedback: saved.feedback } : item)),
      );
    } catch (err) {
      this.error.set((err as Error).message || 'Unable to submit feedback.');
    }
  }

  stopStreaming(): void {
    if (this.stream) {
      this.stream.unsubscribe();
      this.stream = undefined;
    }
    if (this.loading()) {
      this.loading.set(false);
      this.liveStatus.set('Zaakiy stopped responding.');
      this.cleanupOrFinalizeLastAssistant();
    }
  }

  resetChat(): void {
    this.stopStreaming();
    this.activeThreadId.set(null);
    this.messages.set([]);
    this.proposalStates.set({});
    this.error.set(null);
    this.lastPrompt.set(null);
    this.draft = '';
    this.conversationContext.set(null);
    this.isNearBottom.set(true);
  }

  navigate(url: string): void {
    this.router.navigateByUrl(url);
  }

  ngOnDestroy(): void {
    this.stopStreaming();
    this.branchSubscription.unsubscribe();
    this.queryParamsSubscription?.unsubscribe();
    if (this.scrollRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
  }

  private startStream(message: string, history: ZaakiyHistoryItem[]): void {
    this.error.set(null);
    this.loading.set(true);
    this.liveStatus.set('Zaakiy is generating a response.');
    this.isNearBottom.set(true);
    this.scheduleScrollToBottom(true);

    this.stream?.unsubscribe();
    this.stream = this.zaakiy
      .stream(message, history, this.conversationContext(), this.activeThreadId())
      .subscribe({
        next: (event) => {
          if (event.type === 'status' && event.label) {
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1 ? { ...item, statusLabel: event.label } : item,
              ),
            );
          }
          if (event.type === 'done') {
            this.conversationContext.set(event.context ?? null);
            if (event.threadId) {
              this.activeThreadId.set(event.threadId);
            }
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1
                  ? {
                      ...item,
                      statusLabel: undefined,
                      ...(event.messageId ? { id: event.messageId } : {}),
                    }
                  : item,
              ),
            );
            void this.refreshThreads();
          }
          if (event.type === 'navigation') {
            const incoming: ZaakiyNavigationAction[] = event.items?.length
              ? event.items
              : event.label && event.url
                ? [{ label: event.label, url: event.url, ...(event.query ? { query: event.query } : {}) }]
                : [];
            if (incoming.length > 0) {
              const actionKey = (a: ZaakiyNavigationAction) => `${a.url}|${JSON.stringify(a.query ?? {})}`;
              this.messages.update((items) =>
                items.map((item, index) => {
                  if (index !== items.length - 1) return item;
                  const existing = item.actions ?? [];
                  const merged = [...existing];
                  for (const action of incoming) {
                    if (!merged.some((a) => actionKey(a) === actionKey(action))) {
                      merged.push(action);
                    }
                  }
                  return { ...item, actions: merged };
                }),
              );
            }
          }
          if (event.type === 'token' && event.text) {
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1
                  ? { ...item, text: item.text + event.text, statusLabel: undefined }
                  : item,
              ),
            );
            this.scheduleScrollToBottom();
          }
          if (event.voiceText !== undefined) {
            this.messages.update((items) =>
              items.map((item, index) => index === items.length - 1 ? { ...item, voiceText: event.voiceText } : item),
            );
          }
          if (event.block) {
            this.messages.update((items) =>
              items.map((item, index) =>
                index === items.length - 1 ? { ...item, blocks: [...item.blocks, event.block!] } : item,
              ),
            );
            this.scheduleScrollToBottom();
          }
        },
        error: (err: Error) => {
          this.loading.set(false);
          this.error.set(err.message || 'Zaakiy is temporarily unavailable.');
          this.liveStatus.set('Zaakiy encountered an error.');
          this.cleanupOrFinalizeLastAssistant();
        },
        complete: () => {
          this.loading.set(false);
          this.liveStatus.set('Zaakiy finished responding.');
          this.scheduleScrollToBottom();
        },
      });
  }

  private cleanupOrFinalizeLastAssistant(): void {
    this.messages.update((items) => {
      if (items.length === 0) return items;
      const last = items[items.length - 1];
      if (last.role !== 'model') return items;
      const isEmpty =
        !last.text.trim() && last.blocks.length === 0 && (!last.actions || last.actions.length === 0);
      if (isEmpty) {
        return items.slice(0, -1);
      }
      return items.map((item, index) =>
        index === items.length - 1 ? { ...item, statusLabel: undefined } : item,
      );
    });
  }

  private nextLocalId(): string {
    return `zaakiy-msg-${++this.localSeq}`;
  }

  private scheduleScrollToBottom(force = false): void {
    if (!force && !this.isNearBottom()) return;
    if (this.scrollRafId !== null) return;
    const run = () => {
      this.scrollRafId = null;
      const el = this.scrollContainer?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      this.scrollRafId = requestAnimationFrame(run);
    } else {
      run();
    }
  }
}
