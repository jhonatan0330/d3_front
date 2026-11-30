import {
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { DropdownComponent } from 'app/shared/components/dropdown/dropdown/dropdown.component';
import { TimeFrame } from 'app/accounting/domain/TimeFrame';

type Nivel = 'full' | 'año' | 'mes' | 'dia';
type Step = 'nivel' | 'year' | 'month' | 'day';

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const LEVELS: Nivel[] = ['full', 'año', 'mes', 'dia'];

@Component({
  selector: 'period-filter',
  imports: [DropdownComponent],
  templateUrl: './period-filter.component.html',
})
export class PeriodFilterComponent {
  readonly period = input<TimeFrame>();
  readonly periodChange = output<TimeFrame>();
  readonly hideTrigger = input(false);
  readonly lockLevel = input(false);

  protected LEVELS = LEVELS;
  protected MONTHS = MONTHS;
  protected WEEKDAYS = WEEKDAYS;

  protected step = signal<Step>('nivel');
  private level = signal<Nivel>('full');
  protected selectedYear = signal(new Date().getFullYear());
  private selectedMonth = signal(new Date().getMonth());

  private baseYear = computed(() => {
    const fecha = this.period()?.startDate;
    const year = fecha ? new Date(fecha).getFullYear() : NaN;
    return Number.isFinite(year) ? year : new Date().getFullYear();
  });

  private baseMonth = computed(() => {
    const fecha = this.period()?.startDate;
    const month = fecha ? new Date(fecha).getMonth() + 1 : NaN;
    return Number.isFinite(month) ? month : new Date().getMonth() + 1;
  });

  protected yearOptions = computed<string[]>(() => {
    const currentYear = new Date().getFullYear();
    const years: string[] = [];
    for (let y = currentYear; y >= currentYear - 10; y--) {
      years.push(`${y}`);
    }
    return years;
  });

  protected calendarMonthLabel = computed(() => {
    return `${MONTHS[this.selectedMonth()]} ${this.selectedYear()}`;
  });

  protected calendarDays = computed<number[]>(() => {
    const year = this.selectedYear();
    const month = this.selectedMonth();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: number[] = [];
    for (let i = 0; i < offset; i++) {
      days.push(0);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      days.push(d);
    }
    return days;
  });

  protected backLabel = computed(() => {
    switch (this.step()) {
      case 'year': return 'Niveles';
      case 'month': return 'Años';
      case 'day': return 'Meses';
      default: return '';
    }
  });

  protected levelLabel(level: Nivel): string {
    switch (level) {
      case 'full': return 'Todo';
      case 'año': return 'Año';
      case 'mes': return 'Mes';
      case 'dia': return 'Día';
    }
  }

  protected periodLabel(): string {
    const period = this.period();
    if (!period) {
      return this.formatDate(new Date());
    }

    if (period.level === 0) {
      return 'Todo';
    }

    const startDate = period.startDate ? new Date(period.startDate) : new Date();
    if (Number.isNaN(startDate.getTime())) {
      return this.formatDate(new Date());
    }

    if (period.level === 1) {
      return String(period.year || startDate.getFullYear());
    }

    if (period.level === 2) {
      return new Intl.DateTimeFormat('es-ES', {
        month: 'long',
        year: 'numeric',
      }).format(startDate);
    }

    return this.formatDate(startDate);
  }

  protected onLevel(event: Event, level: Nivel, dd: DropdownComponent): void {
    event.stopPropagation();
    if (level === 'full') {
      this.step.set('nivel');
      this.level.set('full');
      this.emitPeriod(null, null);
      dd.close();
      return;
    }
    this.level.set(level);
    this.selectedYear.set(this.baseYear());
    this.selectedMonth.set(this.baseMonth() - 1);
    this.step.set('year');
  }

  protected onBack(event: Event): void {
    event.stopPropagation();
    switch (this.step()) {
      case 'year': this.step.set('nivel'); break;
      case 'month': this.step.set('year'); break;
      case 'day': this.step.set('month'); break;
      default: this.step.set('nivel');
    }
  }

  protected onPickYear(event: Event, year: string, dd: DropdownComponent): void {
    event.stopPropagation();
    this.selectedYear.set(Number(year));
    if (this.activeLevel() === 'año') {
      this.step.set('nivel');
      const selectedYear = Number(year);
      this.emitPeriod(new Date(selectedYear, 0, 1), new Date(selectedYear, 11, 31));
      dd.close();
      return;
    }
    this.step.set('month');
  }

  protected onPickMonth(event: Event, month: string, dd: DropdownComponent): void {
    event.stopPropagation();
    this.selectedMonth.set(MONTHS.indexOf(month));
    const year = this.selectedYear();
    if (this.activeLevel() === 'mes') {
      this.step.set('nivel');
      const monthIndex = MONTHS.indexOf(month) + 1;
      const lastDay = new Date(year, monthIndex, 0).getDate();
      this.emitPeriod(
        new Date(year, monthIndex - 1, 1),
        new Date(year, monthIndex - 1, lastDay)
      );
      dd.close();
      return;
    }
    this.step.set('day');
  }

  protected onPickDay(event: Event, day: number, dd: DropdownComponent): void {
    event.stopPropagation();
    const year = this.selectedYear();
    const month = this.selectedMonth() + 1;
    this.step.set('nivel');
    const date = new Date(year, month - 1, day);
    this.emitPeriod(date, date);
    dd.close();
  }

  protected prevMonth(event: Event): void {
    event.stopPropagation();
    if (this.selectedMonth() === 0) {
      this.selectedMonth.set(11);
      this.selectedYear.update((year) => year - 1);
    } else {
      this.selectedMonth.update((month) => month - 1);
    }
  }

  protected nextMonth(event: Event): void {
    event.stopPropagation();
    if (this.selectedMonth() === 11) {
      this.selectedMonth.set(0);
      this.selectedYear.update((year) => year + 1);
    } else {
      this.selectedMonth.update((month) => month + 1);
    }
  }

  protected isActiveLevel(level: Nivel): boolean {
    return this.periodLevel() === level;
  }

  private periodLevel = computed<Nivel>(() => {
    switch (this.period()?.level) {
      case 1: return 'año';
      case 2: return 'mes';
      case 3: return 'dia';
      default: return 'full';
    }
  });

  protected visibleStep(): Step {
    return this.lockLevel() && this.step() === 'nivel' ? 'year' : this.step();
  }

  protected showBackButton(): boolean {
    return !(this.lockLevel() && this.step() === 'year');
  }

  private activeLevel(): Nivel {
    return this.lockLevel() ? this.periodLevel() : this.level();
  }

  private levelNumber(level: Nivel): number {
    switch (level) {
      case 'año': return 1;
      case 'mes': return 2;
      case 'dia': return 3;
      default: return 0;
    }
  }

  private formatDate(date: Date): string {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  private emitPeriod(startDate: Date | null, endDate: Date | null): void {
    const base = this.period();
    const period = new TimeFrame();
    period.key = base?.key ?? '';
    period.state = base?.state ?? '';
    period.level = this.levelNumber(this.activeLevel());
    period.code = base?.code ?? '';
    period.startDate = startDate ?? base?.startDate ?? new Date();
    period.endDate = endDate ?? base?.endDate ?? period.startDate;
    period.year = period.startDate.getFullYear();
    period.month = period.startDate.getMonth() + 1;
    period.day = period.startDate.getDate();
    period.hour = period.startDate.getHours();
    period.minute = period.startDate.getMinutes();
    this.periodChange.emit(period);
  }
}
