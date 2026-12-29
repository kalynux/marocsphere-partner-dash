import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, input, output, viewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * A window over the page, its content projected. The browser's own dialog: the keyboard stays inside,
 * Escape or a click beside it closes it, and the focus goes back where it was.
 */
@Component({
  selector: 'app-dialog',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="card m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto p-0 text-start backdrop:bg-black/40"
      aria-labelledby="dialog-title" (close)="dismissed.emit()" (click)="beside($event)">
      <div class="p-5">
        <h2 id="dialog-title" class="text-lg font-semibold">{{ title() | translate }}</h2>
        <ng-content />
      </div>
    </dialog>
  `,
})
export class Dialog implements AfterViewInit, OnDestroy {
  readonly title = input.required<string>();
  readonly dismissed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  private readonly before = document.activeElement;

  ngAfterViewInit(): void {
    const el = this.dialog().nativeElement;
    // The tests' browser has no modal dialogs.
    if (typeof el.showModal === 'function') el.showModal();
    else el.setAttribute('open', '');
  }

  /** Returns nothing: a listener that answers `false` cancels the click, and nothing inside could be ticked. */
  protected beside(event: Event): void {
    if (event.target === this.dialog().nativeElement) this.dismissed.emit();
  }

  ngOnDestroy(): void {
    // Taken off the page while open, it does not give the focus back by itself.
    if (this.before instanceof HTMLElement && this.before.isConnected) this.before.focus();
  }
}
