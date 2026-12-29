import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Address } from '@core/models/account';
import { PRODUCT_CATEGORIES, Product, ProductCategory, ProductRequest } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { AddressFields, emptyAddress } from '@shared/ui/address-fields';
import { CountryPipe, SayPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors, problemsOf } from '@shared/utils/errors';
import { fromCentimes, numberOrNull, splitList, textOrNull, toCentimes } from '@shared/utils/format';
import { problemKeys } from '@shared/utils/publish-problems';
import { Message } from '@shared/utils/message';

/** The form's own state: amounts as typed (MAD), lists as text. */
interface Draft {
  name: string;
  description: string;
  category: ProductCategory;
  materials: string;
  manufacturingProcess: string;
  sale: { enabled: boolean; price: string; stock: number | null; weightGrams: number | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null; hsCode: string; customsDescription: string; customsMaterial: string; countryOfOrigin: string };
  workshop: {
    enabled: boolean;
    pricePerPerson: string;
    durationMinutes: number | null;
    maxParticipants: number | null;
    minNoticeHours: number | null;
    description: string;
    meetingAddress: Address;
  };
}

function draftOf(p: Product | null): Draft {
  return {
    name: p?.name ?? '',
    description: p?.description ?? '',
    category: p?.category ?? 'OTHER',
    materials: (p?.materials ?? []).join(', '),
    manufacturingProcess: p?.manufacturingProcess ?? '',
    sale: {
      enabled: p?.sale?.enabled ?? false,
      price: fromCentimes(p?.sale?.price),
      stock: p?.sale?.stock ?? null,
      weightGrams: p?.sale?.weightGrams ?? null,
      lengthCm: p?.sale?.lengthCm ?? null,
      widthCm: p?.sale?.widthCm ?? null,
      heightCm: p?.sale?.heightCm ?? null,
      hsCode: p?.sale?.customs?.hsCode ?? '',
      customsDescription: p?.sale?.customs?.description ?? '',
      customsMaterial: p?.sale?.customs?.material ?? '',
      countryOfOrigin: p?.sale?.customs?.countryOfOrigin ?? 'MA',
    },
    workshop: {
      enabled: p?.workshop?.enabled ?? false,
      pricePerPerson: fromCentimes(p?.workshop?.pricePerPerson),
      durationMinutes: p?.workshop?.durationMinutes ?? null,
      maxParticipants: p?.workshop?.maxParticipants ?? null,
      minNoticeHours: p?.workshop?.minNoticeHours ?? 24,
      description: p?.workshop?.description ?? '',
      meetingAddress: p?.workshop?.meetingAddress ?? emptyAddress(),
    },
  };
}

/** What to write for customs, as an example per category. In English on every screen: so are the lines themselves. */
const CUSTOMS_EXAMPLES: Record<ProductCategory, { hsCode: string; description: string; material: string } | null> = {
  TEXTILES: { hsCode: '6304.92', description: 'Handwoven cotton cushion cover', material: 'Cotton' },
  HOME_DECOR: { hsCode: '8306.29', description: 'Decorative brass ornament', material: 'Brass' },
  JEWELRY: { hsCode: '7113.11', description: 'Handmade silver necklace', material: 'Silver' },
  POTTERY_CERAMICS: { hsCode: '6912.00', description: 'Glazed earthenware cooking pot', material: 'Clay' },
  LEATHERWORK: { hsCode: '4202.21', description: 'Handmade leather handbag', material: 'Leather' },
  METALWORK: { hsCode: '7418.10', description: 'Hammered copper tray', material: 'Copper' },
  WOODWORK: { hsCode: '4420.90', description: 'Thuya wood jewellery box', material: 'Wood' },
  BEAUTY_WELLNESS: { hsCode: '3304.99', description: 'Skin care cream with argan oil', material: 'Argan oil' },
  FOOD_SPICES: { hsCode: '0910.91', description: 'Mixed ground spices', material: 'Spices' },
  MUSICAL_INSTRUMENTS: { hsCode: '9206.00', description: 'Handmade goatskin drum', material: 'Wood and goatskin' },
  CARPETS_RUGS: { hsCode: '5701.10', description: 'Hand-knotted wool carpet', material: 'Wool' },
  BASKETRY: { hsCode: '4602.19', description: 'Handwoven palm leaf basket', material: 'Palm leaves' },
  OTHER: null,
};

/** A filled-in address, or `null` when the partner left it all blank. */
function addressOrNull(a: Address): Address | null {
  return a.fullName.trim() || a.phone.trim() || a.line1.trim() || a.city.trim() ? a : null;
}

/**
 * A product's description, sale and workshop. `PUT` replaces the whole product, so the form
 * always sends everything; an option switched off may stay half filled in.
 */
@Component({
  selector: 'app-product-form',
  imports: [FormsModule, TranslatePipe, SayPipe, AddressFields, CountryPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-form.html',
})
export class ProductForm implements OnInit {
  private readonly artisans = inject(ArtisanService);
  private readonly toasts = inject(Toasts);

  readonly product = input<Product | null>(null);
  readonly saved = output<Product>();

  protected readonly categories = PRODUCT_CATEGORIES;
  protected draft: Draft = draftOf(null);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly problems = signal<string[]>([]);
  protected readonly saving = signal(false);
  /** An artisan who ships abroad cannot publish without the customs data. */
  protected readonly shipsAbroad = signal(false);

  ngOnInit(): void {
    this.draft = draftOf(this.product());
    this.artisans.me().subscribe({ next: (me) => this.shipsAbroad.set(me.exportEligible), error: () => undefined });
  }

  protected example(part: 'hsCode' | 'description' | 'material'): string {
    return CUSTOMS_EXAMPLES[this.draft.category]?.[part] ?? '';
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected setMeeting(a: Address): void {
    this.draft.workshop.meetingAddress = a;
  }

  protected submit(): void {
    if (this.saving()) return;
    const d = this.draft;
    const local: Record<string, Message> = {};
    const price = toCentimes(d.sale.price);
    const perPerson = toCentimes(d.workshop.pricePerPerson);
    if (d.sale.price.trim() && price === null) local['sale.price'] = 'COMMON.AMOUNT_INVALID';
    if (d.workshop.pricePerPerson.trim() && perPerson === null) local['workshop.pricePerPerson'] = 'COMMON.AMOUNT_INVALID';
    if (Object.keys(local).length) {
      this.errors.set(local);
      return;
    }
    const body: ProductRequest = {
      name: d.name.trim(),
      description: textOrNull(d.description),
      category: d.category,
      materials: splitList(d.materials, /,/),
      manufacturingProcess: textOrNull(d.manufacturingProcess),
      sale: {
        enabled: d.sale.enabled,
        price,
        stock: numberOrNull(d.sale.stock),
        weightGrams: numberOrNull(d.sale.weightGrams),
        lengthCm: numberOrNull(d.sale.lengthCm),
        widthCm: numberOrNull(d.sale.widthCm),
        heightCm: numberOrNull(d.sale.heightCm),
        customs: {
          hsCode: textOrNull(d.sale.hsCode),
          description: textOrNull(d.sale.customsDescription),
          material: textOrNull(d.sale.customsMaterial),
          countryOfOrigin: d.sale.countryOfOrigin.trim().toUpperCase(),
        },
      },
      workshop: {
        enabled: d.workshop.enabled,
        pricePerPerson: perPerson,
        durationMinutes: numberOrNull(d.workshop.durationMinutes),
        maxParticipants: numberOrNull(d.workshop.maxParticipants),
        minNoticeHours: numberOrNull(d.workshop.minNoticeHours),
        description: textOrNull(d.workshop.description),
        meetingAddress: addressOrNull(d.workshop.meetingAddress),
      },
    };
    const p = this.product();
    this.saving.set(true);
    this.errors.set({});
    this.problems.set([]);
    (p ? this.artisans.update(p.id, body) : this.artisans.create(body)).subscribe({
      next: (product) => {
        this.saving.set(false);
        this.toasts.success(p ? 'COMMON.SAVED' : 'PRODUCT.CREATED');
        this.saved.emit(product);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(e));
        this.problems.set(problemKeys(problemsOf(e)));
        this.toasts.error(errorKey(e, { PRODUCT_NOT_PUBLISHABLE: 'PRODUCT.ERROR_MUST_STAY_PUBLISHABLE' }));
      },
    });
  }
}
