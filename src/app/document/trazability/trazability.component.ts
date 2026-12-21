import { Component, OnInit, ChangeDetectionStrategy, inject, signal, DestroyRef } from "@angular/core";
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from "@angular/forms";
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from "@angular/material/dialog";
import { DocumentoPlantillaDTO, PedidoVentaCaracteristicaDTO, PedidoVentaDTO } from "app/document/document.types";
import { TemplateService } from "app/document/service/template.service";
import { FormComponent } from "app/document/form/form.component";
import { documentFormDialogConfig } from "app/document/form/document-form.dialog";
import { ManualFormComponent } from "app/accounting/components/manual-form/manual-form.component";
import { ContactsDetailsComponent } from "app/users/components/detail_persons/detail-person.component";
import { PlantillaHelper } from "app/shared/plantilla-helper";
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { DocumentApi } from '../document.api';
import { DocumentoRelacionGestorFilterDTO } from "../document.types";
import { DocumentoRelacionGestorDTO } from "../document.types";
import { PropiedadDTO } from "app/shared/shared.domain";
import { SharedIdResponse } from "app/shared/api-types";
import { VoucherPrepareRequest } from "app/accounting/domain/VoucherPrepareRequest";
import { StatesEnum } from "app/document/form/form.enum";
import { CdkDrag, CdkDragHandle } from "@angular/cdk/drag-drop";
import { MatIcon } from "@angular/material/icon";
import { UpperCasePipe, TitleCasePipe, CurrencyPipe } from "@angular/common";
import { ImageFormatPipe } from "../../shared/local-image";
import { AccountingService } from "app/accounting/accounting.api";

interface OptionTrace {
  value: string;
  viewValue: string;
}

@Component({
  selector: 'trazability',
  templateUrl: './trazability.component.html',
  exportAs: 'trazability',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CdkDrag, CdkDragHandle, MatIcon, UpperCasePipe, TitleCasePipe, CurrencyPipe, ImageFormatPipe]
})
export class TrazabilityComponent implements OnInit {
  readonly defaultAvatarImage = 'assets/images/avatar-default.svg';
  data = inject(MAT_DIALOG_DATA);
  dialogRef = inject<MatDialogRef<TrazabilityComponent>>(MatDialogRef);
  private _traceService = inject(DocumentApi);
  private templateService = inject(TemplateService);
  private accountingService = inject(AccountingService);
  private dialog = inject(MatDialog);
  private notificationCenter = inject(NotificationCenterService);
  private destroyRef = inject(DestroyRef);


  // TRACE
  pagina = 1; // Indica que pagina estamos buscando
  cantidadPagina = 30; // Indica cuantos registros estamos buscando por pagina
  isLoading = signal(false);
  isEnd = signal(false);

  dataProvider: DocumentoRelacionGestorDTO[] = []; // Conjunto de documentos a visualizar
  traceError = signal(false);
  traceFields = signal(new Map<DocumentoRelacionGestorDTO, PedidoVentaCaracteristicaDTO[]>());
  traceFieldsLoading = signal(new Set<DocumentoRelacionGestorDTO>());

  optionsTrace: OptionTrace[] = [
    { value: '1', viewValue: 'Documentos' },
    { value: '2', viewValue: 'Asignaciones' },
    { value: '3', viewValue: 'Mensajes' },
    { value: '4', viewValue: 'Inventario' },
    { value: '5', viewValue: 'Valores' },
    { value: '6', viewValue: 'Reportes' },
    { value: '7', viewValue: 'APIs' },
    { value: '8', viewValue: 'Ubicacion' },
    { value: '9', viewValue: 'Comprobantes' },
    { value: '10', viewValue: 'Errores' }
  ];

  selectedTrace = new FormControl(['1']);

  textDropDown = 'Documentos';
  dropdownOpen = signal(false);

  plantilla: DocumentoPlantillaDTO | null = null; // Contiene la estructura del formulario

  vouchersTemplate: PropiedadDTO[] = [];

  documentName;
  documentState;
  state;

  toggleDropdown() {
    this.dropdownOpen.set(!this.dropdownOpen());
  }

  onCheckboxChange(event: Event) {
    const checkbox = event.target as HTMLInputElement;
    const selected = this.selectedTrace.value ?? [];
    const updated = checkbox.checked
      ? [...selected, checkbox.value]
      : selected.filter((value) => value !== checkbox.value);
    this.setTraceSelection(updated);
    this.listar(1);
  }

  private setTraceSelection(values: string[]) {
    const selected = [...new Set(values.filter((value) =>
      this.optionsTrace.some((option) => option.value === value)
    ))];
    this.selectedTrace.setValue(selected);

    const selectedOptions = this.optionsTrace.filter((option) => selected.includes(option.value));
    this.textDropDown = selectedOptions.length === this.optionsTrace.length
      ? `Todos (${this.optionsTrace.length})`
      : selectedOptions.map((option) => option.viewValue).join(', ') || 'Seleccionar tipos';
  }

  ngOnInit(): void {
    this.plantilla = this.data?.template
      ? this.templateService.getTemplate(this.data.template) ?? null
      : null;
    this.documentName = this.data?.documentName ?? 'Documento';
    this.documentState = this.data?.documentState ?? 'Trazabilidad';
    this.state = this.data?.state;
    if (!this.data?.document) {
      this.notificationCenter.warn('Trazabilidad', 'No se encontró información del documento para consultar el historial.');
      this.dialogRef.close(false);
      return;
    }

    if (this.plantilla) {
      this.vouchersTemplate = PlantillaHelper.buscarValorMultiple(this.plantilla.propiedades, PlantillaHelper.TEMPLATE_VOUCHER)!;
    } else {
      this.vouchersTemplate = [];
    }



    // Colocar los valores iniciales de la consulta historica
    const checksHistorial: PropiedadDTO[] = this.plantilla
      ? PlantillaHelper.buscarValorMultiple(this.plantilla.propiedades, PlantillaHelper.PLANTILLA_HISTORIAL_ACTIVO) ?? []
      : [];
    if (checksHistorial && checksHistorial.length != 0) {
      const initialOptions = ['1'];
      for (let i = 0; i < checksHistorial.length; i++) {
        switch (checksHistorial[i].valor) {
          case "1"://Documentos
            initialOptions.push(this.optionsTrace[0].value);
            break;
          case "2"://Asignaciones
            initialOptions.push(this.optionsTrace[1].value);
            break;
          case "3"://Mensajes
            initialOptions.push(this.optionsTrace[2].value);
            break;
          case "4"://Inventario
            initialOptions.push(this.optionsTrace[3].value);
            break;
          case "5"://Valores
            initialOptions.push(this.optionsTrace[4].value);
            break;
          case "6"://Reportes
            initialOptions.push(this.optionsTrace[5].value);
            break;
          case "7"://API
            initialOptions.push(this.optionsTrace[6].value);
            break;
          case "8"://Ubicacion
            initialOptions.push(this.optionsTrace[7].value);
            break;
          case "9"://comprobantes
            initialOptions.push(this.optionsTrace[8].value);
            break;
          case "10"://errores
            initialOptions.push(this.optionsTrace[9].value);
            break;
        }
      }
      this.setTraceSelection(initialOptions);
    }
    this.listar(1);
  }

  /*******************************  TRACE *********************/
  getDateFormat(oldDate: any) {
    const date = oldDate instanceof Date ? oldDate : new Date(oldDate);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    return date.toLocaleString('es-CO', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  getAppliedValue(initialValue: string, finalValue: string): number | null {
    if (!initialValue || !finalValue) {
      return null;
    }

    const initial = Number(initialValue);
    const final = Number(finalValue);
    if (!Number.isFinite(initial) || !Number.isFinite(final)) {
      return null;
    }

    return Math.abs(initial - final);
  }

  listar(_pagina: number) {
    if (this.isLoading()) {
      return;
    }
    this.dropdownOpen.set(false);
    const entity: DocumentoRelacionGestorFilterDTO = new DocumentoRelacionGestorFilterDTO();
    entity.documentoPrincipal = this.data.document;

    const doc: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[0].value) ? '1' : '0';
    const asg: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[1].value) ? '1' : '0';
    const msj: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[2].value) ? '1' : '0';
    const inv: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[3].value) ? '1' : '0';
    const val: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[4].value) ? '1' : '0';
    const rep: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[5].value) ? '1' : '0';
    const api: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[6].value) ? '1' : '0';
    const loc: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[7].value) ? '1' : '0';
    const cct: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[8].value) ? '1' : '0';
    const err: string = this.selectedTrace.value!.find((item) => item === this.optionsTrace[9].value) ? '1' : '0';
    entity.estado = doc + asg + msj + inv + val + rep + api + loc + cct + err;
    // if (this.selectedTrace.value.find((item) => item === this.optionsTrace[0].value)) { entity.estado = '1111111111'; }

    if (_pagina === 1) {
      this.dataProvider = [];
      this.traceFields.set(new Map());
      this.traceFieldsLoading.set(new Set());
      this.isEnd.set(false);
      this.traceError.set(false);
    }
    if (entity.estado === '0000000000') {
      this.isEnd.set(true);
      return;
    }
    entity.paginacionRegistroInicial = this.cantidadPagina * (_pagina - 1);
    entity.paginacionRegistroFinal = this.cantidadPagina;
    this.pagina = _pagina;
    this.isLoading.set(true);
    this._traceService.getTrace(entity).subscribe({
      next: (dataResult: DocumentoRelacionGestorDTO[]) => {
        if (dataResult) {
          const _fullQuantity = dataResult.length;
          for (let index = dataResult.length - 1; index >= 0; index--) {
            const element = dataResult[index];
            if ((element.estadoInicial || element.estadoFinal) && element.estadoInicial !== element.estadoFinal) {

              if (index !== (dataResult.length - 1)
                && dataResult[index + 1].documentoModificador === element.documentoModificador
                && dataResult[index + 1].estadoFinal === element.estadoInicial) {

                dataResult[index + 1].nombre = element.nombre;

                if (!dataResult[index + 1].estados) {
                  dataResult[index + 1].estados = [];
                  dataResult[index + 1].estados.push(element.estadoInicial);
                }
                dataResult[index + 1].estados.push(element.estadoFinal);
                dataResult.splice(index, 1);

              } else {
                if (!element.estados) {
                  element.estados = [];
                }
                element.estados.push(element.estadoInicial);
                element.estados.push(element.estadoFinal);
              }
            }
          }
          if (this.pagina === 1) {
            this.dataProvider = dataResult;
          } else {
            this.dataProvider = this.dataProvider.concat(dataResult);
          }
          if (_fullQuantity === this.cantidadPagina) {
            this.pagina++;
          } else {
            this.isEnd.set(true);
            this.pagina = 1;
          }
        }
        this.isLoading.set(false);
      },
      error: (err: any) => {
        this.isLoading.set(false);
        this.traceError.set(true);
      }
    });
  }

  showTraceField2Document(_gestor: DocumentoRelacionGestorDTO) {
    if (this.traceFields().has(_gestor) || this.traceFieldsLoading().has(_gestor)) {
      return;
    }

    this.traceFieldsLoading.update((loading) => new Set(loading).add(_gestor));
    this._traceService.getTraceFields(_gestor.documentoPrincipal, _gestor.transaccion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (_dataResult: PedidoVentaCaracteristicaDTO[]) => {
          this.traceFields.update((fields) => new Map(fields).set(_gestor, _dataResult ?? []));
          this.traceFieldsLoading.update((loading) => {
            const updated = new Set(loading);
            updated.delete(_gestor);
            return updated;
          });
        },
        error: () => {
          this.traceFieldsLoading.update((loading) => {
            const updated = new Set(loading);
            updated.delete(_gestor);
            return updated;
          });
          this.notificationCenter.error('Trazabilidad', 'No se pudieron cargar los campos del movimiento.');
        }
      });
  }

  showTraceDocument(_id: string, _template: string) {
    const _doc: PedidoVentaDTO = new PedidoVentaDTO();
    _doc.plantilla = _template;
    _doc.llaveTabla = _id;
    this.dialog.open(FormComponent, documentFormDialogConfig(_doc));
  }

  showVoucherAccount(pService: PropiedadDTO) {
    if (this.data.document) {
      const _prepare: VoucherPrepareRequest = new VoucherPrepareRequest();
      _prepare.documentId = this.data.document;
      _prepare.serviceId = pService.campo;
      this.isLoading.set(true);
      this.accountingService
        .getVoucherOfDocument(_prepare)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (value: SharedIdResponse) => {
            if (value && value.id) {
              this.dialog.open(ManualFormComponent, { maxHeight: '90vh', data: { key: value.id, catalogId: null } })
                .afterClosed().subscribe({ error: () => { } });
            } else {
              this.notificationCenter.info('Comprobante', 'No se encontro comprobante para este documento');
            }
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            if (this.state && this.state !== StatesEnum.INACTIVE) {
              this.vouchersTemplate.forEach((item) => {
                if (item.valor === pService.valor) {
                  item.estado = 'CONSULTADO';
                }
              });
            }

          },
        });
    }
  }

  generateVoucher(pServiceId: string) {
    if (this.data.document) {
      const _prepare: VoucherPrepareRequest = new VoucherPrepareRequest();
      _prepare.documentId = this.data.document;
      _prepare.serviceId = pServiceId
      this.isLoading.set(true);
      this.accountingService
        .generateVoucher(_prepare)
        .subscribe({
          next: () => {
            this.notificationCenter.info('Comprobante', 'Se envio a generar el comprobante por favor consulte de nuevo');
            this.isLoading.set(false);
            this.vouchersTemplate.forEach((item) => {
              if (item.campo === pServiceId) {
                item.estado = 'A';
              }
            });
          },
          error: () => {
            this.isLoading.set(false);
          },
        });
    }
  }

  isSameDay(current: string | Date, pIndex: number): boolean {

    if (pIndex === 0 || !this.dataProvider || this.dataProvider.length === 0) {
      return false;
    }
    const fecha1 = new Date(current);
    const fecha2 = new Date(this.dataProvider[pIndex - 1].fecha);

    return fecha1.getFullYear() === fecha2.getFullYear() &&
      fecha1.getMonth() === fecha2.getMonth() &&
      fecha1.getDate() === fecha2.getDate();
  }


  getRelativeFormat(date: string | Date): string {
    const fecha = new Date(date);
    const hoy = new Date();

    // Normalizamos ambas fechas a medianoche
    const fechaUTC = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
    const hoyUTC = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

    const diffTiempo = hoyUTC.getTime() - fechaUTC.getTime();
    const diffDias = Math.floor(diffTiempo / (1000 * 60 * 60 * 24));

    if (diffDias === 0) return 'hoy';
    if (diffDias === 1) return 'ayer';
    if (diffDias < 30) return `hace ${diffDias} días`;
    if (diffDias < 60) return 'hace un mes';
    const meses = Math.floor(diffDias / 30);
    return `hace ${meses} meses`;
  }

  trackByFn(index: number, item: any): any {
    return item.llaveTabla || index;
  }



  onUsuarioClick(pUsuario): void {
    this.dialog.open(ContactsDetailsComponent, { maxHeight: '90vh', data: { key: pUsuario } })
      .afterClosed().subscribe({ error: () => { } });
  }

  onTraceImageError(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.dataset['fallbackApplied'] === 'true') {
      image.style.display = 'none';
      return;
    }

    image.dataset['fallbackApplied'] = 'true';
    image.src = this.defaultAvatarImage;
  }


}