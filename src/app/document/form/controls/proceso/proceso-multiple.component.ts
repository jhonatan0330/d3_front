import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject } from '@angular/core';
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
export class ProcesoMultipleComponent {
  private readonly templateService = inject(TemplateService);

  @Input({ required: true }) data!: PedidoVentaCaracteristicaDTO;
  @Input({ required: true }) structure!: DocumentoPlantillaCaracteristicaDTO;
  @Input() acciones: PropiedadDTO[] | null = null;
  @Input() formIsEnabled = false;
  @Input() dataProvider: PedidoVentaDTO[] | undefined;
  @Input() isEnabled = false;
  @Input() isLoading = false;
  @Input() isInvisible = false;
  @Input() isSectionInvisible = false;
  @Input() herencia = false;
  @Input() readQR = false;
  @Input() scannerEnabled = false;
  @Input() labelSearch = '';
  @Input() titulo = '';
  @Input() isLoadingList = false;
  @Input() isEndList = true;
  @Input() hasSearchPane = false;
  @Input() fControlCantidadPagina!: FormControl;
  @Input() cantidadPaginaOpciones: number[] = [];
  @Input() fControlDateStart!: FormControl;
  @Input() fControlDateEnd!: FormControl;
  @Input() fControlCheck!: FormControl;
  @Input() fControlSearch!: FormControl;
  @Input() fCheckActivo!: FormControl;
  @Input() fCheckInactivo!: FormControl;
  @Input() fCheckFinalizado!: FormControl;

  @Output() processFieldRequested = new EventEmitter<void>();
  @Output() createActionRequested = new EventEmitter<{ template: string; property: string }>();
  @Output() createMenuRequested = new EventEmitter<{ dropdown: DropdownComponent; event: Event }>();
  @Output() openRequested = new EventEmitter<PedidoVentaDTO>();
  @Output() addRequested = new EventEmitter<PedidoVentaDTO>();
  @Output() removeRequested = new EventEmitter<PedidoVentaDTO>();
  @Output() searchRequested = new EventEmitter<number>();
  @Output() addVisibleRequested = new EventEmitter<void>();
  @Output() toggleScannerRequested = new EventEmitter<void>();
  @Output() scanSucceeded = new EventEmitter<string>();
  @Output() loadMoreRequested = new EventEmitter<void>();

  mobileProcessTab: 'search' | 'selected' = 'search';
  showFilterState = false;

  getColor(state: string): string {
    return this.templateService.getColor(state)!;
  }

  getColorFont(state: string): string {
    return this.templateService.getColorFont(state);
  }
}
