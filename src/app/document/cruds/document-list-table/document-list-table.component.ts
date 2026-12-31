import { CurrencyPipe, DatePipe } from '@angular/common';
import { SelectionModel } from '@angular/cdk/collections';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import {
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
} from '@angular/material/table';
import { DocumentoPlantillaDTO, PedidoVentaDTO, ReporteBaseDTO } from 'app/document/document.types';
import { TemplateService } from 'app/document/service/template.service';
import { FormReportService } from 'app/report/business/form-report.service';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { PlantillaHelper } from 'app/shared/plantilla-helper';
import { DropdownComponent } from 'app/shared/components/dropdown/dropdown/dropdown.component';
import { DropdownItemComponent } from 'app/shared/components/dropdown/dropdown-item/dropdown-item.component';

@Component({
    selector: 'app-document-list-table',
    templateUrl: './document-list-table.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'min-h-0 min-w-0 flex-1' },
    imports: [
        CurrencyPipe,
        DatePipe,
        MatIcon,
        MatTable,
        MatColumnDef,
        MatHeaderCellDef,
        MatHeaderCell,
        MatCellDef,
        MatCell,
        MatHeaderRowDef,
        MatHeaderRow,
        MatRowDef,
        MatRow,
        DropdownComponent,
        DropdownItemComponent,
    ],
})
export class DocumentListTableComponent {
    private readonly templateService = inject(TemplateService);
    private readonly reportService = inject(FormReportService);
    private readonly notificationCenter = inject(NotificationCenterService);

    readonly template = input<DocumentoPlantillaDTO | null>(null);
    readonly documents = input<PedidoVentaDTO[]>([]);
    readonly selection = input.required<SelectionModel<PedidoVentaDTO>>();
    readonly documentSelected = output<PedidoVentaDTO>();
    readonly selectionCountChange = output<number>();

    private lastSelectedSegmentRow: PedidoVentaDTO | null = null;

    readonly displayedColumns = computed(() => {
        const template = this.template();
        if (!template) {
            return [];
        }

        const columns: string[] = [];
        if (template.reportes?.length) {
            columns.push('select');
        }
        columns.push('nombre');
        if (!PlantillaHelper.isEmpty(template.propiedades, PlantillaHelper.FORM_DESCRIPCION)) {
            columns.push('descripcion');
        }
        columns.push('estadoExpediente', 'fecha');
        if (!PlantillaHelper.isEmpty(template.propiedades, PlantillaHelper.FORM_TOTAL)) {
            columns.push('valor');
        }
        columns.push('detalles');
        if (template.reportes?.length) {
            columns.push('acciones');
        }
        return columns;
    });

    getColor(stateId: string): string | null {
        return this.templateService.getColor(stateId);
    }

    getColorFont(stateId: string): string | null {
        return this.templateService.getColorFont(stateId);
    }

    isAllSelected(): boolean {
        return this.documents().length > 0
            && this.selection().selected.length === this.documents().length;
    }

    masterToggle(): void {
        if (this.isAllSelected()) {
            this.selection().clear();
        } else {
            this.documents().forEach(row => this.selection().select(row));
        }
        this.emitSelectionCount();
    }

    toggleRow(row: PedidoVentaDTO): void {
        this.selection().toggle(row);
        this.lastSelectedSegmentRow = row;
        this.emitSelectionCount();
    }

    multipleSelect(event: MouseEvent, row: PedidoVentaDTO): void {
        if (event.shiftKey) {
            const lastIndex = this.lastSelectedSegmentRow
                ? this.documents().findIndex(
                    element => element.llaveTabla === this.lastSelectedSegmentRow?.llaveTabla,
                )
                : 0;
            let end = this.documents().findIndex(element => element.llaveTabla === row.llaveTabla);
            let start = lastIndex;

            if (start > end) {
                [start, end] = [end, start];
            }
            this.documents().slice(start, end + 1).forEach(document => this.selection().select(document));
            this.emitSelectionCount();
        }
        this.lastSelectedSegmentRow = row;
    }

    checkboxLabel(row?: PedidoVentaDTO): string {
        if (!row) {
            return `${this.isAllSelected() ? 'deselect' : 'select'} all`;
        }
        return `${this.selection().isSelected(row) ? 'deselect' : 'select'} row ${row.nombre}`;
    }

    showReport(reporte: ReporteBaseDTO, document: PedidoVentaDTO | null): void {
        if (!reporte) {
            return;
        }
        const baseUrl = this.reportService.buildReportUrl(reporte, document?.llaveTabla ?? '');
        const selected = this.selection().selected;

        if (selected.length > 0) {
            let message = `Vas a imprimir ${selected.length} documentos.`;
            if (selected.length > 50) {
                message += ` Lo haremos abriendo ${Math.ceil(selected.length / 50)} pestañas en tu explorador, ¿estás de acuerdo?`;
            }
            this.notificationCenter.fire({
                title: 'Impresión de varios documentos',
                text: message,
                icon: 'info',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Sí, quiero continuar',
                cancelButtonText: 'No, paremos',
            }).then(result => {
                if (!result.isConfirmed) {
                    return;
                }
                let keys = '';
                for (let index = 0; index < selected.length; index++) {
                    keys += `${selected[index].llaveTabla};`;
                    if ((index + 1) % 50 === 0) {
                        window.open(`${baseUrl}&P_MULTIPLE=${keys}`, '_blank');
                        keys = '';
                    }
                }
                if (keys) {
                    window.open(`${baseUrl}&P_MULTIPLE=${keys}`, '_blank');
                }
            });
            return;
        }
        window.open(baseUrl, '_blank');
    }

    private emitSelectionCount(): void {
        this.selectionCountChange.emit(this.selection().selected.length);
    }
}
