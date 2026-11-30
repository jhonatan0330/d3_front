import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { EMPTY, Subject, catchError, finalize, switchMap } from 'rxjs';
import { AccountingService } from 'app/accounting/accounting.api';
import { ResultMapDTO } from 'app/accounting/domain/ResultMapDTO';
import { TimeFrame } from 'app/accounting/domain/TimeFrame';
import { PeriodFilterComponent } from 'app/accounting/components/period-filter/period-filter.component';

interface ResultMapRangeDialogData {
  accountId: string;
  accountName?: string;
  level: number;
}

interface DateRange {
  startDate: string;
  endDate: string;
}

@Component({
  selector: 'result-map-range',
  templateUrl: './result-map-range.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [DatePipe, DecimalPipe, PeriodFilterComponent],
})
export class ResultMapRangeComponent {
  private readonly dialogRef = inject<MatDialogRef<ResultMapRangeComponent>>(MatDialogRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly accountingService = inject(AccountingService);
  protected readonly data = inject<ResultMapRangeDialogData>(MAT_DIALOG_DATA);
  private readonly rangeRequests = new Subject<DateRange | null>();

  protected readonly startPeriod = signal(this.createPeriod(new Date()));
  protected readonly endPeriod = signal(this.createPeriod(new Date()));
  protected readonly records = signal<ResultMapDTO[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal(false);
  protected readonly invalidRange = signal(false);
  protected readonly level = this.data.level;
  protected readonly levelLabel = ['Todo', 'Año', 'Mes', 'Día'][this.data.level] ?? 'Periodo';

  protected readonly chartRows = computed(() => {
    const records = this.records();
    const maxValue = records.reduce(
      (max, record) => Math.max(max, Math.abs(Number(record.value ?? 0))),
      0,
    );
    return records.map((record) => {
      const value = Number(record.value ?? 0);
      return {
        record,
        value,
        width: maxValue === 0 ? 0 : (Math.abs(value) / maxValue) * 100,
      };
    });
  });

  constructor() {
    this.rangeRequests
      .pipe(
        switchMap((range) => {
          if (!range) return EMPTY;
          this.loading.set(true);
          this.error.set(false);
          return this.accountingService
            .getResultMapByRange(
              this.data.accountId,
              range.startDate,
              range.endDate,
              this.data.level,
            )
            .pipe(
              catchError(() => {
                this.records.set([]);
                this.error.set(true);
                return EMPTY;
              }),
              finalize(() => this.loading.set(false)),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((records) => {
        this.records.set(records ?? []);
        this.loading.set(false);
      });

    this.loadRecords();
  }

  protected onStartPeriodChange(period: TimeFrame): void {
    this.startPeriod.set(period);
    this.loadRecords();
  }

  protected onEndPeriodChange(period: TimeFrame): void {
    this.endPeriod.set(period);
    this.loadRecords();
  }

  protected formatNumber(value: number | null | undefined): string {
    return new Intl.NumberFormat('es-ES').format(Number(value ?? 0));
  }

  protected close(): void {
    this.dialogRef.close();
  }

  private loadRecords(): void {
    const startDate = this.level === 0 ? new Date() : this.startPeriod().startDate;
    const endDate = this.level === 0 ? startDate : this.endPeriod().endDate;
    if (!startDate || !endDate || startDate.getTime() > endDate.getTime()) {
      this.invalidRange.set(true);
      this.error.set(false);
      this.records.set([]);
      this.rangeRequests.next(null);
      return;
    }

    this.invalidRange.set(false);
    this.rangeRequests.next({
      startDate: this.formatApiDate(startDate),
      endDate: this.formatApiDate(endDate),
    });
  }

  private createPeriod(baseDate: Date): TimeFrame {
    const period = new TimeFrame();
    const level = this.data.level;
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const day = baseDate.getDate();

    period.level = level;
    period.year = year;
    period.month = month + 1;
    period.day = day;
    if (level === 0) {
      period.startDate = baseDate;
      period.endDate = baseDate;
    } else if (level === 1) {
      period.startDate = new Date(year, 0, 1);
      period.endDate = new Date(year, 11, 31);
    } else if (level === 2) {
      period.startDate = new Date(year, month, 1);
      period.endDate = new Date(year, month + 1, 0);
    } else {
      period.startDate = new Date(year, month, day);
      period.endDate = new Date(year, month, day);
    }
    return period;
  }

  private formatApiDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
