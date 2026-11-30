import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { from, switchMap } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { BaseComponent } from '../base/base.component';
import { MatFormField, MatLabel, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { TitleCasePipe } from '@angular/common';

@Component({
    selector: 'app-gps',
    templateUrl: './gps.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatFormField,MatLabel,MatPrefix,MatIcon,MatInput,FormsModule,ReactiveFormsModule,MatSuffix,TitleCasePipe]
})
export class GpsComponent extends BaseComponent implements OnInit {
  dialog = inject(MatDialog);
  private notificationCenter = inject(NotificationCenterService);


  fControl = new FormControl('');

  ngOnInit(): void {
    super.ngOnInit();
    this.fControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.actualizar();
    });
    if (!this.data || !this.data.llaveTabla) {
      if (this.required) { this.getLocation(); }
    } else {
      if (this.data.valorText) {
        this.fControl.setValue(this.data.valorText);
      }
    }
  }

  actualizar(): void {
    const nuevoValor = this.fControl.value;
    if (this.data.valorText !== nuevoValor) {
      this.data.valorText = nuevoValor!;
      this.avisarModificacion();
      if (this.data.valorText) { this.showMap(); }
    }
  }

  getLocation() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        if (!pos) { return; }
        const crd = pos.coords;
        if (!crd) { return; }
        this.fControl.setValue(crd.latitude + "," + crd.longitude);
      }, this.error, {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
      });
    } else {
        this.notificationCenter.warn("Change Browser", "Geolocation is not supported by this browser.");
    }
  }

  error(err) {
     this.notificationCenter.error(`ERROR(${err.code})`, err.message);
  }

  showMap() {
    if (!this.data || !this.data.valorText) {
      this.notificationCenter.warn("Sin coordenadas", "No se reconocen las coordenadas.");
      return;
    }
    const coma = this.data.valorText.indexOf(",");
    if (coma <= 0) {
      this.notificationCenter.warn("Sin coordenadas", "No reconocemos el separador de las coordenadas.");
      return;
    }
    const data = {
      latitude: this.data.valorText.substring(0, coma),
      longitud: this.data.valorText.substring(coma + 1),
      nombre: this.structure.nombre
    };
    return from(import('./ol-map/ol-map.component'))
      .pipe(
        switchMap(({ OlMapComponent }) => this.dialog.open(OlMapComponent, {
          width: '90vw',
          height: '90vh',
          maxWidth: '90vw',
          disableClose: true,
          data
        }).afterClosed()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: res => {
          if (res) {
            this.fControl.setValue(res.lat + "," + res.lon);
          }
        },
        error: () => this.notificationCenter.error('No se pudo cargar el mapa', 'Intenta de nuevo.')
      });
  }

  

}
