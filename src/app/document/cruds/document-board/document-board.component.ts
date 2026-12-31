import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { MatIcon } from '@angular/material/icon';
import {
    DocumentoPlantillaCaracteristicaDTO,
    DocumentoPlantillaDTO,
    PedidoVentaCaracteristicaDTO,
    PedidoVentaDTO,
} from 'app/document/document.types';
import { StatesEnum } from 'app/document/form/form.enum';
import { TemplateService } from 'app/document/service/template.service';
import { PlantillaHelper } from 'app/shared/plantilla-helper';

export interface DocumentBoardTransitionRequest {
    document: PedidoVentaDTO;
    sourceState: string;
    targetState: string;
}

@Component({
    imports: [CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, DatePipe, MatIcon],
    selector: 'app-document-board',
    styleUrl: './document-board.component.scss',
    templateUrl: './document-board.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentBoardComponent {
    private readonly templateService = inject(TemplateService);

    readonly template = input<DocumentoPlantillaDTO | null>(null);
    readonly documents = input<PedidoVentaDTO[]>([]);
    readonly documentSelected = output<PedidoVentaDTO>();
    readonly reportRequested = output<PedidoVentaDTO>();
    readonly transitionRequested = output<DocumentBoardTransitionRequest>();
    readonly activeStates = computed(() => this.orderedStates().filter(state => state.estadoDocumento === StatesEnum.ACTIVE));
    readonly closedStates = computed(() => this.orderedStates().filter(state => state.estadoDocumento !== StatesEnum.ACTIVE));

    stateId(state: { llaveTabla: string; estadoDocumento: string }): string {
        return state.llaveTabla || state.estadoDocumento;
    }

    stateColor(stateId: string): string {
        return this.templateService.getColor(stateId) ?? '#64748b';
    }

    stateTextColor(stateId: string): string {
        return this.templateService.getColorFont(stateId);
    }

    stateCategory(stateCode: string): string {
        if (stateCode === StatesEnum.FINALIZADO) {
            return 'Finalizado';
        }
        if (stateCode === StatesEnum.INACTIVE) {
            return 'Inactivo';
        }
        return 'Cierre';
    }

    documentsForState(stateId: string): PedidoVentaDTO[] {
        return this.documents().filter(document => document.estadoExpediente === stateId);
    }

    visibleFields(document: PedidoVentaDTO): {
        name: string;
        value: string;
        details: string[];
    }[] {
        const definitions = new Map(
            (this.template()?.caracteristicas ?? [])
                .map(field => [field.llaveTabla || field.codigo, field]),
        );

        return (document.caracteristicas ?? [])
            .map(characteristic => this.toVisibleField(characteristic, definitions))
            .filter((field): field is { name: string; value: string; details: string[] } => field !== null);
    }

    dropDocument(
        event: CdkDragDrop<PedidoVentaDTO[], PedidoVentaDTO[], PedidoVentaDTO>,
        targetState: string,
    ): void {
        const order = event.item.data;
        const sourceState = order.estadoExpediente;
        if (!order.llaveTabla || !sourceState || sourceState === targetState) {
            return;
        }

        this.transitionRequested.emit({ document: order, sourceState, targetState });
    }

    private orderedStates(): NonNullable<DocumentoPlantillaDTO['estados']> {
        return [...(this.template()?.estados ?? [])].sort((left, right) => left.prioridad - right.prioridad);
    }

    private toVisibleField(
        characteristic: PedidoVentaCaracteristicaDTO,
        definitions: Map<string, DocumentoPlantillaCaracteristicaDTO>,
    ): { name: string; value: string; details: string[] } | null {
        const definition = characteristic.campoDTO ?? definitions.get(characteristic.campo);
        if (definition && !PlantillaHelper.isEmpty(definition.propiedades, PlantillaHelper.INVISIBLE)) {
            return null;
        }

        const details = (characteristic.detalles ?? []).map(detail => {
            const name = detail.nombre || detail.productoCodigo || detail.producto || 'Detalle';
            const quantity = detail.cantidadTotal || detail.cantidad || 0;
            return quantity ? `${quantity} × ${name}` : name;
        });
        const relatedDocuments = (characteristic.expedientes ?? [])
            .map(related => related.descripcion || related.nombre)
            .filter((value): value is string => !!value);
        const value = this.fieldValue(characteristic);
        if (!value && !details.length && !relatedDocuments.length) {
            return null;
        }

        return {
            name: definition?.nombre || characteristic.campoDTO?.nombre || characteristic.campo,
            value,
            details: [...details, ...relatedDocuments],
        };
    }

    private fieldValue(characteristic: PedidoVentaCaracteristicaDTO): string {
        if (characteristic.valorText?.trim()) {
            return characteristic.valorText.trim();
        }
        if (typeof characteristic.valorNumero === 'number' && Number.isFinite(characteristic.valorNumero)) {
            return String(characteristic.valorNumero);
        }
        if (characteristic.valorFecha) {
            return new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' })
                .format(new Date(characteristic.valorFecha));
        }
        return characteristic.valorOpcion || characteristic.valorAuxiliar || '';
    }

}
