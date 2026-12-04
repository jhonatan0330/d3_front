import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { IndicatorDTO } from 'app/accounting/domain/IndicatorDTO';
import { AccountRecordDTO } from 'app/accounting/domain/AccountRecordDTO';
import { TimeFrame } from 'app/accounting/domain/TimeFrame';
import { IndicadoresService } from 'app/accounting/business/indicadores.service';
import { ImageFormatPipe } from 'app/shared/local-image';
import { PeriodFilterComponent } from 'app/accounting/components/period-filter/period-filter.component';
import { DocumentApi } from 'app/document/document.api';
import { FormComponent } from 'app/document/form/form.component';
import { documentFormDialogConfig } from 'app/document/form/document-form.dialog';
import { PedidoVentaDTO, PedidoVentaFilterDTO } from 'app/document/document.types';

interface IndicatorTableData {
  indicador: IndicatorDTO;
  period?: TimeFrame;
  periodLabel?: string;
}

@Component({
  selector: 'indicator-table',
  templateUrl: './indicator-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [DecimalPipe, ImageFormatPipe, PeriodFilterComponent],
})
export class IndicatorTableComponent {
  private dialogRef = inject<MatDialogRef<IndicatorTableComponent>>(MatDialogRef);
  private destroyRef = inject(DestroyRef);
  private indicadoresService = inject(IndicadoresService);
  private documentApi = inject(DocumentApi);
  private dialog = inject(MatDialog);
  data = inject<IndicatorTableData>(MAT_DIALOG_DATA);

  protected indicador = this.data.indicador;
  protected selectedPeriod = signal<TimeFrame>(this.data.period ?? this.createDefaultPeriod());
  protected periodLabel = signal<string>(this.data.periodLabel ?? this.resolvePeriodLabel(this.selectedPeriod()));
  protected tabla = signal<AccountRecordDTO[]>([]);
  protected rowsWithAccumulatedValue = computed(() => {
    let accumulatedValue = 0;
    return this.tabla().map((record) => {
      accumulatedValue += record.value ?? 0;
      return { record, accumulatedValue };
    });
  });
  protected loading = signal(false);

  constructor() {
    this.loadTabla();
  }

  protected loadTabla(): void {
    this.loading.set(true);
    const periodo = this.resolvePeriodApiValue(this.selectedPeriod());
    this.indicadoresService
      .getTablaIndicador(this.indicador.llaveTabla, periodo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tabla) => {
          this.tabla.set(tabla ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.tabla.set([]);
          this.loading.set(false);
        },
      });
  }

  protected onPeriodChange(period: TimeFrame): void {
    this.selectedPeriod.set(period);
    this.periodLabel.set(this.resolvePeriodLabel(period));
    this.loadTabla();
  }

  protected close(): void {
    this.dialogRef.close();
  }

  protected openMainDocument(record: AccountRecordDTO, event: Event): void {
    event.preventDefault();
    if (!record.mainDocument) return;

    const filter = new PedidoVentaFilterDTO();
    filter.llaveTabla = record.mainDocument;
    this.documentApi
      .consultarDocumento(filter)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (document) => {
          const pedidoVenta: PedidoVentaDTO = document ?? new PedidoVentaDTO();
          pedidoVenta.llaveTabla = document?.llaveTabla ?? record.mainDocument;
          this.dialog.open(FormComponent, documentFormDialogConfig(pedidoVenta));
        },
      });
  }

  protected onImageError(event: Event): void {
    (event.target as HTMLImageElement).src = 'assets/icons/icon-192x192.png';
  }

  protected formatFactDate(value: string | Date | null | undefined): string {
    if (!value) return '';
    if (value instanceof Date) {
      return new Intl.DateTimeFormat('es-ES', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit',
      }).format(value);
    }
    const raw = String(value);
    const normalized = raw.includes('@') ? raw.replace('@', 'T') : raw;
    const date = new Date(normalized);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat('es-ES', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit',
      }).format(date);
    }
    return raw.replace('@', ' ');
  }

  private createDefaultPeriod(): TimeFrame {
    const now = new Date();
    const period = new TimeFrame();
    period.level = 3;
    period.year = now.getFullYear();
    period.month = now.getMonth() + 1;
    period.day = now.getDate();
    period.startDate = new Date(period.year, period.month - 1, period.day);
    period.endDate = new Date(period.year, period.month - 1, period.day);
    return period;
  }

  private resolvePeriodApiValue(period: TimeFrame): string {
    if (period.level === 0) return '0';
    const year = period.year || period.startDate?.getFullYear() || new Date().getFullYear();
    const month = period.month || (period.startDate?.getMonth() ?? 0) + 1 || 1;
    const day = period.day || period.startDate?.getDate() || 1;
    if (period.level === 1) return `${year}`;
    if (period.level === 2) return `${year}-${String(month).padStart(2, '0')}`;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  private resolvePeriodLabel(period: TimeFrame): string {
    if (period.level === 0) return 'Todo';
    const year = period.year || period.startDate?.getFullYear() || new Date().getFullYear();
    const month = period.month || (period.startDate?.getMonth() ?? 0) + 1 || 1;
    const day = period.day || period.startDate?.getDate() || 1;
    if (period.level === 1) return `${year}`;
    if (period.level === 2) return `${year}-${String(month).padStart(2, '0')}`;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
}
