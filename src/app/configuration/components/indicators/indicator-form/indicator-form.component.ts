import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { IndicatorTargetListComponent } from '../indicator-target-list/indicator-target-list.component';
import { IndicatorDTO } from 'app/accounting/domain/IndicatorDTO';
import { IndicatorConfigService } from 'app/configuration/configuracion.api';
import { ImageUploaderComponent } from 'app/upload/components/image-uploader/image-uploader.component';
import { ProcessSelectorComponent } from '../../shared/process-selector/process-selector.component';
import { PropertyPanelComponent } from '../../shared/property-panel/property-panel.component';
import { IdDialogData } from '../../shared/dialog-data';
import { DialogDragHandleDirective } from '../../shared/dialog-drag-handle.directive';

@Component({
  selector: 'app-indicator-form',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule, ImageUploaderComponent, ProcessSelectorComponent, IndicatorTargetListComponent, DialogDragHandleDirective],
  templateUrl: './indicator-form.component.html',
})
export class IndicatorFormComponent implements OnInit {
  private notificationCenter = inject(NotificationCenterService);
  public dialogRef = inject<MatDialogRef<IndicatorFormComponent>>(MatDialogRef);
  public data = inject<IdDialogData | null>(MAT_DIALOG_DATA);
  private dialog = inject(MatDialog);
  private service = inject(IndicatorConfigService);
  private cdr = inject(ChangeDetectorRef);

  indicador: IndicatorDTO = new IndicatorDTO();
  cargando = false;

  ngOnInit(): void {
    if (this.data?.id) {
      this.loadIndicador(this.data.id);
      return;
    }
    this.indicador = new IndicatorDTO();
    this.indicador.estado = 'A';
    this.indicador.propiedades = [];
  }

  private loadIndicador(id: string): void {
    this.cargando = true;
    this.service.getIndicadorById(id).subscribe({
      next: (result) => {
        this.cargando = false;
        if (!result) {
          this.notificationCenter.error('Indicador no encontrado', 'No existe un indicador con la clave solicitada.');
          this.dialogRef.close();
          return;
        }
        this.indicador = { ...result, propiedades: result.propiedades || [] };
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargando = false;
        this.dialogRef.close();
      }
    });
  }

  openPropiedades(): void {
    if (!this.indicador.llaveTabla) return;
    this.dialog.open(PropertyPanelComponent, {
      width: '800px', maxWidth: '95vw', maxHeight: '90vh', disableClose: true,
      data: { campoKey: this.indicador.llaveTabla, tipoOrigen: 'I', titulo: this.indicador.nombre }
    });
  }

  onSubmit(): void {
    this.cargando = true;
    const { targets: _targets, ...indicator } = this.indicador;

    const codigo = (indicator.codigo || '').trim();
    if (codigo) {
      indicator.codigo = codigo;
    } else if (!indicator.llaveTabla) {
      delete (indicator as Partial<IndicatorDTO>).codigo;
    }

    const request = indicator.llaveTabla
      ? this.service.updateIndicador(indicator)
      : this.service.createIndicador(indicator);
    request.subscribe({
      next: (res) => {
        this.cargando = false;
        this.notificationCenter.fire('Éxito', this.indicador.llaveTabla ? 'Indicador actualizado correctamente' : 'Indicador creado correctamente', 'success');
        this.dialogRef.close(res);
      },
      error: () => {
        this.cargando = false;
      },
    });
  }
}
