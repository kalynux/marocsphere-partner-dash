import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ImageRoutes } from '@core/services/artisan.service';
import { ImageRef } from '@core/models/partner';
import { errorKey } from '../utils/errors';
import { Message } from '../utils/message';
import { Icon } from './icon';
import { SayPipe } from './pipes';

const MAX_IMAGES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * The photos of a product or an experience: upload, cover, order, replace, remove. The API
 * checks everything again (the type from the bytes); the checks here only save a slow upload
 * that would be refused.
 */
@Component({
  selector: 'app-image-manager',
  imports: [TranslatePipe, SayPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-muted-foreground">{{ 'IMAGES.HINT' | translate: { count: images().length, max: max } }}</p>
      <label class="btn-primary cursor-pointer" [class.pointer-events-none]="busy() || images().length >= max" [class.opacity-50]="busy() || images().length >= max">
        <app-icon name="plus" [size]="16" /> {{ 'IMAGES.ADD' | translate }}
        <input type="file" class="hidden" accept="image/jpeg,image/png,image/webp" multiple (change)="add($event)" [disabled]="busy() || images().length >= max" />
      </label>
    </div>
    @if (error()) {
      <p class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{{ error() | say }}</p>
    }
    @if (images().length) {
      <ul class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        @for (img of images(); track img.id; let i = $index; let last = $last) {
          <li class="overflow-hidden rounded-xl border border-border bg-card">
            <div class="relative aspect-square bg-muted">
              <img [src]="img.url" alt="" class="h-full w-full object-cover" loading="lazy" />
              @if (img.cover) {
                <span class="absolute start-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">{{ 'IMAGES.COVER' | translate }}</span>
              }
            </div>
            <div class="flex flex-wrap items-center gap-1 p-2">
              <button type="button" class="rounded p-1 hover:bg-muted disabled:opacity-30" [disabled]="busy() || i === 0" (click)="move(i, -1)" [title]="'IMAGES.MOVE_BEFORE' | translate">
                <app-icon name="arrowLeft" [size]="16" class="rtl:rotate-180" />
              </button>
              <button type="button" class="rounded p-1 hover:bg-muted disabled:opacity-30" [disabled]="busy() || last" (click)="move(i, 1)" [title]="'IMAGES.MOVE_AFTER' | translate">
                <app-icon name="arrowLeft" [size]="16" class="rotate-180 rtl:rotate-0" />
              </button>
              @if (!img.cover) {
                <button type="button" class="rounded px-2 py-1 text-xs font-medium hover:bg-muted" [disabled]="busy()" (click)="makeCover(img)">{{ 'IMAGES.MAKE_COVER' | translate }}</button>
              }
              <span class="flex-1"></span>
              <label class="cursor-pointer rounded p-1 hover:bg-muted" [title]="'IMAGES.REPLACE' | translate">
                <app-icon name="image" [size]="16" />
                <input type="file" class="hidden" accept="image/jpeg,image/png,image/webp" (change)="replace(img, $event)" [disabled]="busy()" />
              </label>
              <button type="button" class="rounded p-1 text-destructive hover:bg-red-50" [disabled]="busy()" (click)="remove(img)" [title]="'IMAGES.REMOVE' | translate">
                <app-icon name="trash" [size]="16" />
              </button>
            </div>
          </li>
        }
      </ul>
    } @else {
      <div class="mt-4 rounded-xl border-2 border-dashed border-border py-10 text-center text-sm text-muted-foreground">{{ 'IMAGES.NONE' | translate }}</div>
    }
  `,
})
export class ImageManager implements OnInit {
  readonly routes = input.required<ImageRoutes>();
  readonly initial = input<ImageRef[]>([]);
  /** The list after every change, so the page can refresh its cover. */
  readonly changed = output<ImageRef[]>();

  protected readonly images = signal<ImageRef[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<Message>('');
  protected readonly max = MAX_IMAGES;

  ngOnInit(): void {
    this.images.set(this.initial());
  }

  protected async add(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    this.error.set('');
    const room = MAX_IMAGES - this.images().length;
    if (files.length > room) this.error.set('IMAGES.ERROR_LIMIT');
    await this.work(async () => {
      for (const file of files.slice(0, room)) {
        const problem = check(file);
        if (problem) {
          this.error.set(problem);
          continue;
        }
        await firstValueFrom(this.routes().upload(file, false));
      }
    });
  }

  protected async replace(img: ImageRef, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const problem = check(file);
    if (problem) {
      this.error.set(problem);
      return;
    }
    await this.work(() => firstValueFrom(this.routes().replace(img.id, file)));
  }

  protected remove(img: ImageRef): Promise<void> {
    return this.work(() => firstValueFrom(this.routes().remove(img.id)));
  }

  protected makeCover(img: ImageRef): Promise<void> {
    return this.work(() => firstValueFrom(this.routes().cover(img.id)));
  }

  protected move(index: number, by: -1 | 1): Promise<void> {
    const ids = this.images().map((i) => i.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    return this.work(() => firstValueFrom(this.routes().order(ids)));
  }

  /** Runs a change, then reads the list back: the API decides the cover and the order. */
  private async work(change: () => Promise<unknown>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await change();
    } catch (e) {
      this.error.set(errorKey(e));
    }
    try {
      const list = await firstValueFrom(this.routes().list());
      this.images.set(list);
      this.changed.emit(list);
    } catch (e) {
      this.error.set(errorKey(e));
    }
    this.busy.set(false);
  }
}

function check(file: File): string {
  if (!TYPES.includes(file.type)) return 'IMAGES.ERROR_NOT_IMAGE';
  if (file.size > MAX_BYTES) return 'IMAGES.ERROR_TOO_LARGE';
  return '';
}
