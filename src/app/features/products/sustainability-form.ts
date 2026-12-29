import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ENERGY_SOURCES, PACKAGING_TYPES, PRODUCTION_TYPES, SOURCES, Sustainability, SustainabilityForm } from '@core/models/partner';
import { ArtisanService } from '@core/services/artisan.service';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { numberOrNull, textOrNull } from '@shared/utils/format';
import { SayPipe } from '@shared/ui/pipes';
import { Message } from '@shared/utils/message';

function formOf(s: Sustainability | null): SustainabilityForm {
  return {
    materials: {
      mainMaterial: s?.materials.mainMaterial ?? '',
      rawMaterialSource: s?.materials.rawMaterialSource ?? 'LOCAL',
      materialSource: s?.materials.materialSource ?? 'LOCAL',
      usesNaturalDyes: s?.materials.usesNaturalDyes ?? false,
      usesRecycledMaterials: s?.materials.usesRecycledMaterials ?? false,
      usesOrganicMaterials: s?.materials.usesOrganicMaterials ?? false,
      recycledMaterialPercent: s?.materials.recycledMaterialPercent ?? null,
      localSourcingPercent: s?.materials.localSourcingPercent ?? null,
      productWeightKg: s?.materials.productWeightKg ?? null,
    },
    production: {
      productionType: s?.production.productionType ?? 'HANDMADE',
      productionHours: s?.production.productionHours ?? null,
      energySource: s?.production.energySource ?? 'MIXED',
      usesRenewableEnergy: s?.production.usesRenewableEnergy ?? false,
      waterRecycling: s?.production.waterRecycling ?? false,
      waterUsageLiters: s?.production.waterUsageLiters ?? null,
      wasteRecycledPercent: s?.production.wasteRecycledPercent ?? null,
      recyclesWaste: s?.production.recyclesWaste ?? false,
    },
    logistics: {
      packagingType: s?.logistics.packagingType ?? 'STANDARD',
      transportDistanceKm: s?.logistics.transportDistanceKm ?? null,
      usesLocalSuppliers: s?.logistics.usesLocalSuppliers ?? false,
      usesRecycledMaterialsPractice: s?.logistics.usesRecycledMaterialsPractice ?? false,
    },
  };
}

/** The sustainability questionnaire of one product; the server computes the score and the badge. */
@Component({
  selector: 'app-sustainability-form',
  imports: [FormsModule, TranslatePipe, SayPipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sustainability-form.html',
})
export class SustainabilityFormView implements OnInit {
  private readonly artisans = inject(ArtisanService);
  private readonly toasts = inject(Toasts);

  readonly productId = input.required<string>();
  readonly current = input<Sustainability | null>(null);
  readonly saved = output<Sustainability>();

  protected form: SustainabilityForm = formOf(null);
  protected readonly result = signal<Sustainability | null>(null);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly saving = signal(false);
  protected readonly sources = SOURCES;
  protected readonly energies = ENERGY_SOURCES;
  protected readonly productions = PRODUCTION_TYPES;
  protected readonly packagings = PACKAGING_TYPES;

  ngOnInit(): void {
    this.form = formOf(this.current());
    this.result.set(this.current());
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected submit(): void {
    if (this.saving()) return;
    const f = this.form;
    const body: SustainabilityForm = {
      materials: {
        ...f.materials,
        mainMaterial: textOrNull(f.materials.mainMaterial),
        recycledMaterialPercent: numberOrNull(f.materials.recycledMaterialPercent),
        localSourcingPercent: numberOrNull(f.materials.localSourcingPercent),
        productWeightKg: numberOrNull(f.materials.productWeightKg),
      },
      production: {
        ...f.production,
        productionHours: numberOrNull(f.production.productionHours),
        waterUsageLiters: numberOrNull(f.production.waterUsageLiters),
        wasteRecycledPercent: numberOrNull(f.production.wasteRecycledPercent),
      },
      logistics: { ...f.logistics, transportDistanceKm: numberOrNull(f.logistics.transportDistanceKm) },
    };
    this.saving.set(true);
    this.errors.set({});
    this.artisans.sustainability(this.productId(), body).subscribe({
      next: (s) => {
        this.saving.set(false);
        this.result.set(s);
        this.saved.emit(s);
        this.toasts.success('SUSTAINABILITY.SAVED');
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(e));
        this.toasts.error(errorKey(e));
      },
    });
  }
}
