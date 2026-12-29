import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { ImageRoutes } from '@core/services/artisan.service';
import { ImageRef } from '@core/models/partner';
import { errorKey } from '../utils/errors';
import { Message } from '../utils/message';
import { Icon } from './icon';
import { Photo } from './photo';
import { SayPipe } from './pipes';
import { ReasonDialog } from './reason-dialog';

const MAX_IMAGES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** Refusals of one photo: the next ones may still go. Anything else stops the sending. */
const OF_ONE_PHOTO = ['UPLOAD_NOT_AN_IMAGE', 'UPLOAD_IMAGE_UNREADABLE', 'UPLOAD_IMAGE_TOO_MANY_PIXELS', 'UPLOAD_TOO_LARGE'];

interface Problem {
  /** The name of the file refused; `''` when the problem is not about one photo. */
  file: string;
  message: Message;
}

/**
 * The photos of a product or an experience: upload, cover, order, replace, remove. Photos go one
 * after the other (the API resizes each, a few seconds). It checks everything again (the type from
 * the bytes); the checks here only save a slow upload that would be refused.
 */
@Component({
  selector: 'app-image-manager',
  imports: [TranslatePipe, SayPipe, Icon, Photo, ReasonDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-muted-foreground">{{ 'IMAGES.HINT' | translate: { count: images().length, max: max } }}</p>
      @if (images().length < max) {
        <label class="btn-primary relative cursor-pointer focus-within:ring-2 focus-within:ring-offset-2" [class.pointer-events-none]="busy()" [class.opacity-50]="busy()">
          <app-icon name="plus" [size]="16" /> {{ 'IMAGES.ADD' | translate }}
          <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" multiple (change)="add($event)" [disabled]="busy()" />
        </label>
      }
    </div>
    @if (sending(); as s) {
      <p class="mt-3 text-sm text-muted-foreground" role="status">{{ 'IMAGES.SENDING' | translate: s }}</p>
    }
    @if (problems().length) {
      <ul class="mt-3 space-y-1 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
        @for (p of problems(); track $index) {
          <li>
            @if (p.file) {
              <bdi class="break-all font-semibold">{{ p.file }}</bdi> –
            }
            {{ p.message | say }}
          </li>
        }
      </ul>
    }
    @if (images().length) {
      <ul class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        @for (img of images(); track img.id; let i = $index; let last = $last) {
          <li class="overflow-hidden rounded-xl border border-border bg-card">
            <div class="relative aspect-square">
              <app-photo [url]="img.url" [sizes]="img.sizes" at="(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw" [alt]="'IMAGES.NUMBER' | translate: { number: i + 1 }" />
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
              <label class="relative cursor-pointer rounded p-1 focus-within:ring-2 hover:bg-muted" [title]="'IMAGES.REPLACE' | translate">
                <app-icon name="image" [size]="16" />
                <span class="sr-only">{{ 'IMAGES.REPLACE' | translate }}</span>
                <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="replace(img, $event)" [disabled]="busy()" />
              </label>
              <button type="button" class="rounded p-1 text-destructive hover:bg-red-50" [disabled]="busy()" (click)="removing.set(img)" [title]="'IMAGES.REMOVE' | translate">
                <app-icon name="trash" [size]="16" />
              </button>
            </div>
          </li>
        }
      </ul>
    } @else {
      <div class="mt-4 rounded-xl border-2 border-dashed border-border py-10 text-center text-sm text-muted-foreground">{{ 'IMAGES.NONE' | translate }}</div>
    }
    @if (removing(); as img) {
      <app-reason-dialog title="IMAGES.REMOVE_TITLE" text="IMAGES.REMOVE_TEXT" action="COMMON.DELETE" [danger]="true" [busy]="busy()" (confirm)="remove(img)" (cancel)="removing.set(null)" />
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
  protected readonly sending = signal<{ number: number; count: number } | null>(null);
  protected readonly problems = signal<Problem[]>([]);
  protected readonly removing = signal<ImageRef | null>(null);
  protected readonly max = MAX_IMAGES;

  ngOnInit(): void {
    this.images.set(this.initial());
  }

  protected async add(event: Event): Promise<void> {
    const files = taken(event);
    if (!files.length) return;
    const room = MAX_IMAGES - this.images().length;
    await this.work(async () => {
      if (files.length > room) this.report('', 'IMAGES.ERROR_LIMIT');
      const chosen = files.slice(0, room);
      for (const [i, file] of chosen.entries()) {
        this.sending.set({ number: i + 1, count: chosen.length });
        const image = await this.send(file, () => firstValueFrom(this.routes().upload(file, false)));
        if (image) this.images.update((list) => [...list, image]);
      }
    });
  }

  protected async replace(img: ImageRef, event: Event): Promise<void> {
    const [file] = taken(event);
    if (!file) return;
    await this.work(async () => {
      this.sending.set({ number: 1, count: 1 });
      await this.send(file, () => firstValueFrom(this.routes().replace(img.id, file)));
    });
  }

  protected async remove(img: ImageRef): Promise<void> {
    await this.work(() => firstValueFrom(this.routes().remove(img.id)));
    this.removing.set(null);
  }

  protected makeCover(img: ImageRef): Promise<void> {
    return this.work(() => firstValueFrom(this.routes().cover(img.id)));
  }

  protected move(index: number, by: -1 | 1): Promise<void> {
    const ids = this.images().map((i) => i.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    return this.work(() => firstValueFrom(this.routes().order(ids)));
  }

  /** Sends one photo. One refused for itself is reported, and the next ones go on. */
  private async send(file: File, upload: () => Promise<ImageRef>): Promise<ImageRef | null> {
    const wrong = check(file);
    if (wrong) {
      this.report(file.name, wrong);
      return null;
    }
    try {
      return await upload();
    } catch (e) {
      if (!OF_ONE_PHOTO.includes(ApiError.from(e).code)) throw e;
      this.report(file.name, errorKey(e));
      return null;
    }
  }

  private report(file: string, message: Message): void {
    this.problems.update((list) => [...list, { file, message }]);
  }

  /** Runs a change, then reads the list back: the API decides the cover and the order. */
  private async work(change: () => Promise<unknown>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problems.set([]);
    try {
      await change();
    } catch (e) {
      this.report('', errorKey(e));
    }
    this.sending.set(null);
    try {
      const list = await firstValueFrom(this.routes().list());
      this.images.set(list);
      this.changed.emit(list);
    } catch (e) {
      if (!this.problems().length) this.report('', errorKey(e));
    }
    this.busy.set(false);
  }
}

/** The files just chosen; the field is emptied, so the same one can be chosen again. */
function taken(event: Event): File[] {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  return files;
}

function check(file: File): string {
  if (!TYPES.includes(file.type)) return 'IMAGES.ERROR_NOT_IMAGE';
  if (file.size > MAX_BYTES) return 'IMAGES.ERROR_TOO_LARGE';
  return '';
}
