import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe, NgClass, TitleCasePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  DocumentoPlantillaCaracteristicaDTO,
  PedidoVentaCaracteristicaDTO,
  PedidoVentaDTO,
} from 'app/document/document.types';
import { PropiedadDTO } from 'app/shared/shared.domain';
import { TemplateService } from 'app/document/service/template.service';
import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import {
  MatDateRangeInput,
  MatDateRangePicker,
  MatDatepickerToggle,
  MatEndDate,
  MatStartDate,
} from '@angular/material/datepicker';
import { MatIcon } from '@angular/material/icon';
import { DropdownComponent } from 'app/shared/components/dropdown/dropdown/dropdown.component';
import { DropdownItemComponent } from 'app/shared/components/dropdown/dropdown-item/dropdown-item.component';
import { ImageFormatPipe } from 'app/shared/local-image';
import { BarcodeScannerComponent } from '../shared/barcode-scanner/barcode-scanner.component';

@Component({
  selector: 'app-proceso-multiple',
  templateUrl: './proceso-multiple.component.html',
  styleUrls: ['./proceso-multiple.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    DatePipe,
    DecimalPipe,
    NgClass,
    TitleCasePipe,
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatSuffix,
    MatDateRangeInput,
    MatDateRangePicker,
    MatDatepickerToggle,
    MatStartDate,
    MatEndDate,
    MatIcon,
    DropdownComponent,
    DropdownItemComponent,
    ImageFormatPipe,
    BarcodeScannerComponent,
  ],
})
export class ProcesoMultipleComponent implements OnInit, OnChanges {
  private readonly templateService = inject(TemplateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cantidadPaginaOpciones = [30, 50, 100];
  readonly fControlCantidadPagina = new FormControl(30);
  readonly fControlDateStart = new FormControl<Date | null>(null);
  readonly fControlDateEnd = new FormControl<Date | null>(null);
  readonly fControlCheck = new FormControl(false);
  readonly fControlSearch = new FormControl<string | null>(null);
  readonly fCheckActivo = new FormControl(true);
  readonly fCheckInactivo = new FormControl(false);
  readonly fCheckFinalizado = new FormControl(true);
  private nextPage = 1;
  hasMoreResults = false;

  @Input({ required: true }) data!: PedidoVentaCaracteristicaDTO;
  @Input({ required: true }) structure!: DocumentoPlantillaCaracteristicaDTO;
  @Input() acciones: PropiedadDTO[] | null = null;
  @Input() formIsEnabled = false;
  @Input() dataProvider: PedidoVentaDTO[] | undefined;
  @Input() isEnabled = false;
  @Input() isLoading = false;
  @Input() solicitarFechas = false;
  @Input() isInvisible = false;
  @Input() isSectionInvisible = false;
  @Input() herencia = false;
  @Input() readQR = false;
  @Input() scannerEnabled = false;
  @Input() labelSearch = '';
  @Input() titulo = '';
  @Input() isLoadingList = false;
  @Input() hasSearchPane = false;
  @Input() searchPageResult: { page: number; hasMore: boolean } | null = null;
  @Input() clearExactSearch = 0;

  @Output() processFieldRequested = new EventEmitter<void>();
  @Output() createActionRequested = new EventEmitter<{ template: string; property: string }>();
  @Output() createMenuRequested = new EventEmitter<{ dropdown: DropdownComponent; event: Event }>();
  @Output() openRequested = new EventEmitter<PedidoVentaDTO>();
  @Output() addRequested = new EventEmitter<PedidoVentaDTO>();
  @Output() removeRequested = new EventEmitter<PedidoVentaDTO>();
  @Output() searchRequested = new EventEmitter<ProcesoMultipleSearchRequest>();
  @Output() addVisibleRequested = new EventEmitter<void>();
  @Output() toggleScannerRequested = new EventEmitter<void>();
  @Output() scanSucceeded = new EventEmitter<string>();
  @Output() loadMoreRequested = new EventEmitter<ProcesoMultipleSearchRequest>();

  mobileProcessTab: 'search' | 'selected' = 'search';
  showFilterState = false;

  ngOnInit(): void {
    if (this.isEnabled && this.solicitarFechas) {
      const today = new Date();
      this.fControlDateStart.setValue(today);
      this.fControlDateEnd.setValue(today);
    }

    this.fControlCantidadPagina.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((pageSize) => {
        if (pageSize) {
          this.search(1);
        }
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['searchPageResult'] && this.searchPageResult) {
      this.hasMoreResults = this.searchPageResult.hasMore;
      this.nextPage = this.searchPageResult.hasMore ? this.searchPageResult.page + 1 : 1;
    }

    if (changes['clearExactSearch'] && !changes['clearExactSearch'].firstChange) {
      this.fControlSearch.setValue(null);
    }
  }

  search(page: number): void {
    if (this.isLoadingList) {
      return;
    }

    if (page === 1) {
      this.hasMoreResults = false;
      this.nextPage = 1;
    }

    this.searchRequested.emit(this.createSearchRequest(page));
  }

  loadMore(): void {
    if (this.hasMoreResults && !this.isLoadingList) {
      this.loadMoreRequested.emit(this.createSearchRequest(this.nextPage));
    }
  }

  onScanResult(value: string): void {
    this.fControlCheck.setValue(true);
    this.fControlSearch.setValue(value);
    this.search(1);
    this.scanSucceeded.emit(value);
  }

  toggleScanner(): void {
    if (!this.scannerEnabled) {
      this.fControlCheck.setValue(true);
      this.fControlSearch.setValue(null);
    }
    this.toggleScannerRequested.emit();
  }

  private createSearchRequest(page: number): ProcesoMultipleSearchRequest {
    return {
      page,
      pageSize: this.fControlCantidadPagina.value ?? 30,
      exactCode: this.fControlCheck.value ?? false,
      query: this.fControlSearch.value,
      dateStart: this.fControlDateStart.value,
      dateEnd: this.fControlDateEnd.value,
      active: this.fCheckActivo.value ?? false,
      inactive: this.fCheckInactivo.value ?? false,
      finalized: this.fCheckFinalizado.value ?? false,
    };
  }

  getColor(state: string): string {
    return this.templateService.getColor(state)!;
  }

  getColorFont(state: string): string {
    return this.templateService.getColorFont(state);
  }
}

export interface ProcesoMultipleSearchRequest {
  page: number;
  pageSize: number;
  exactCode: boolean;
  query: string | null;
  dateStart: Date | null;
  dateEnd: Date | null;
  active: boolean;
  inactive: boolean;
  finalized: boolean;
}
