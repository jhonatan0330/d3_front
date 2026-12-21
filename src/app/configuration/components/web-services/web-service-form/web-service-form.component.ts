import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { WebServiceDTO } from 'app/document/document.types';
import { WebServiceConfigService } from 'app/configuration/configuracion.api';
import { ProcessSelectorComponent } from '../../shared/process-selector/process-selector.component';
import { PropertyPanelComponent } from '../../shared/property-panel/property-panel.component';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IdDialogData } from '../../shared/dialog-data';
import { DialogDragHandleDirective } from '../../shared/dialog-drag-handle.directive';

@Component({
    selector: 'app-web-service-form',
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule, ProcessSelectorComponent, DialogDragHandleDirective],
    templateUrl: './web-service-form.component.html',
})
export class WebServiceFormComponent implements OnInit {
    public dialogRef = inject<MatDialogRef<WebServiceFormComponent>>(MatDialogRef);
    public data = inject<IdDialogData | null>(MAT_DIALOG_DATA);
    private service = inject(WebServiceConfigService);
    private dialog = inject(MatDialog);
    private notificationCenter = inject(NotificationCenterService);
    private cdr = inject(ChangeDetectorRef);

    ws: WebServiceDTO = new WebServiceDTO();
    cargando = false;

    ngOnInit(): void {
        if (this.data?.id) {
            this.loadWebService(this.data.id);
            return;
        }
        this.ws = new WebServiceDTO();
        this.ws.estado = 'A';
        this.ws.tipo = 'A';
    }

    private loadWebService(id: string): void {
        this.cargando = true;
        this.service.getWebServiceById(id).subscribe({
            next: (result) => {
                this.cargando = false;
                if (!result) {
                    this.notificationCenter.error('Web Service no encontrado', 'No existe un Web Service con la clave solicitada.');
                    this.dialogRef.close();
                    return;
                }
                this.ws = { ...result, tipo: result.tipo ?? 'A' };
                this.cdr.markForCheck();
            },
            error: () => {
                this.cargando = false;
                this.dialogRef.close();
            }
        });
    }

    openPropiedades(): void {
        if (!this.ws.llaveTabla) return;
        this.dialog.open(PropertyPanelComponent, {
            disableClose: true,
            width: '800px', maxWidth: '95vw', maxHeight: '90vh',
            data: { campoKey: this.ws.llaveTabla, tipoOrigen: 'W', titulo: this.ws.nombre }
        });
    }

    onSubmit(): void {
        this.cargando = true;
        const request = this.ws.llaveTabla
            ? this.service.updateWebService(this.ws)
            : this.service.createWebService(this.ws);
        request.subscribe({
            next: (res) => {
                this.cargando = false;
                this.notificationCenter.fire('Éxito', this.ws.llaveTabla ? 'Web Service actualizado correctamente' : 'Web Service creado correctamente', 'success');
                this.dialogRef.close(res);
            },
            error: () => {
                this.cargando = false;
            },
        });
    }
}
