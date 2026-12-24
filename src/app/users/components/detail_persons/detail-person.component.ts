import { Component, ChangeDetectionStrategy, inject, signal, computed, DestroyRef, OnInit } from '@angular/core';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';

import { DatePipe } from '@angular/common';
import { FormComponent } from 'app/document/form/form.component';
import { documentFormDialogConfig } from 'app/document/form/document-form.dialog';
import { PedidoVentaDTO } from 'app/document/document.types';
import { MatIcon } from '@angular/material/icon';
import { UsersService } from 'app/users/business/users.services';
import { AuthenticationApi } from 'app/authentication/authentication.api';
import { ChangePictureComponent } from 'app/layout/change-picture/change-picture.component';
import { UsuarioDTO } from 'app/users/domain/UsuarioDTO';
import { UsuarioAutenticacionDTO } from 'app/authentication/domain/UsuarioAutenticacionDTO';
import { RolAccesoFilterDTO } from 'app/authentication/domain/RolAccesoFilterDTO';
import { LayoutService } from 'app/layout/layout.service';
import { PropertyService } from 'app/configuration/configuracion.api';
import { PropiedadDTO } from 'app/shared/shared.domain';

@Component({
    selector: 'contacts-details',
    templateUrl: 'detail-person.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [DatePipe, MatIcon, ChangePictureComponent]
})
export class ContactsDetailsComponent implements OnInit {
    private _contactsService = inject(UsersService);
    private authenticationApi = inject(AuthenticationApi);
    private propertyService = inject(PropertyService);
    data = inject<{ key: string }>(MAT_DIALOG_DATA);
    private dialogRef = inject<MatDialogRef<ContactsDetailsComponent>>(MatDialogRef);
    readonly layoutService = inject(LayoutService);
    private dialog = inject(MatDialog);
    private destroyRef = inject(DestroyRef);

    contact = toSignal(
        this._contactsService.getContactById(this.data.key),
        { initialValue: new UsuarioDTO() }
    );

    isSameUser = computed(() => {
        const c = this.contact();
        return Boolean(c.llaveTabla) && this.layoutService.user().llaveTabla === c.llaveTabla;
    });
    tags = signal<RolAccesoFilterDTO[]>([]);
    propiedades = signal<PropiedadDTO[]>([]);
    cargandoPropiedades = signal(true);
    errorPropiedades = signal(false);
    autenticaciones = signal<
        Pick<UsuarioAutenticacionDTO, 'llaveTabla' | 'estado' | 'fechaCreacion' | 'fechaMaxima'>[]
    >([]);
    cargandoAutenticaciones = signal(false);
    autenticacionesConsultadas = signal(false);
    errorAutenticaciones = signal(false);
    autenticacionEnEdicion = signal<string | null>(null);
    fechaMaximaEditada = signal('');
    guardandoAutenticacion = signal<string | null>(null);

    ngOnInit(): void {
        this.cargarPropiedades();
    }

    cargarPropiedades(): void {
        this.cargandoPropiedades.set(true);
        this.errorPropiedades.set(false);
        this.propertyService.getProperties({ campo: this.data.key, estado: 'A' })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (propiedades) => {
                    this.propiedades.set(propiedades ?? []);
                    this.cargandoPropiedades.set(false);
                },
                error: () => {
                    this.errorPropiedades.set(true);
                    this.cargandoPropiedades.set(false);
                }
            });
    }

    cargarAutenticaciones(): void {
        if (!this.layoutService.isAdmin() || !this.data.key) {
            return;
        }

        this.autenticacionesConsultadas.set(true);
        this.cargandoAutenticaciones.set(true);
        this.errorAutenticaciones.set(false);
        this.authenticationApi.getUserAuthentications(this.data.key)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (autenticaciones) => {
                    this.autenticaciones.set(autenticaciones ?? []);
                    this.cargandoAutenticaciones.set(false);
                },
                error: () => {
                    this.errorAutenticaciones.set(true);
                    this.cargandoAutenticaciones.set(false);
                }
            });
    }

    iniciarEdicionFechaMaxima(autenticacion: Pick<UsuarioAutenticacionDTO, 'llaveTabla' | 'fechaMaxima'>): void {
        if (!this.layoutService.isAdmin() || !autenticacion.llaveTabla) {
            return;
        }

        this.autenticacionEnEdicion.set(autenticacion.llaveTabla);
        this.fechaMaximaEditada.set(this.fechaAInput(autenticacion.fechaMaxima));
        this.errorAutenticaciones.set(false);
    }

    actualizarFechaMaxima(event: Event): void {
        const input = event.target;
        if (input instanceof HTMLInputElement) {
            this.fechaMaximaEditada.set(input.value);
        }
    }

    cancelarEdicionFechaMaxima(): void {
        this.autenticacionEnEdicion.set(null);
        this.fechaMaximaEditada.set('');
    }

    guardarFechaMaxima(autenticacion: Pick<UsuarioAutenticacionDTO, 'llaveTabla'>): void {
        const authenticationId = autenticacion.llaveTabla;
        const fechaMaxima = this.fechaMaximaAFormatoApi(this.fechaMaximaEditada());
        if (!this.layoutService.isAdmin() || !authenticationId || !fechaMaxima || !this.data.key) {
            return;
        }

        this.guardandoAutenticacion.set(authenticationId);
        this.errorAutenticaciones.set(false);
        this.authenticationApi.updateAuthenticationMaxDate(this.data.key, authenticationId, fechaMaxima)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (autenticacionActualizada) => {
                    this.autenticaciones.update((autenticaciones) =>
                        autenticaciones.map((item) =>
                            item.llaveTabla === authenticationId ? autenticacionActualizada : item
                        )
                    );
                    this.guardandoAutenticacion.set(null);
                    this.cancelarEdicionFechaMaxima();
                },
                error: () => {
                    this.guardandoAutenticacion.set(null);
                    this.errorAutenticaciones.set(true);
                }
            });
    }

    private fechaAInput(fecha: Date | string): string {
        const valor = fecha instanceof Date ? fecha : new Date(fecha);
        if (Number.isNaN(valor.getTime())) {
            return '';
        }

        const partes = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Bogota',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(valor);
        const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
            partes.find((item) => item.type === tipo)?.value ?? '';

        return `${parte('year')}-${parte('month')}-${parte('day')}T${parte('hour')}:${parte('minute')}`;
    }

    private fechaMaximaAFormatoApi(fecha: string): string | null {
        const match = fecha.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
        if (!match) {
            return null;
        }

        const [, year, month, day, hour, minute] = match;
        const valor = new Date(Date.UTC(
            Number(year),
            Number(month) - 1,
            Number(day),
            Number(hour),
            Number(minute)
        ));
        if (
            valor.getUTCFullYear() !== Number(year)
            || valor.getUTCMonth() + 1 !== Number(month)
            || valor.getUTCDate() !== Number(day)
            || valor.getUTCHours() !== Number(hour)
            || valor.getUTCMinutes() !== Number(minute)
        ) {
            return null;
        }

        return `${year}-${month}-${day}@${hour}:${minute}:00.000-0500`;
    }

    cerrar() {
        this.dialogRef.close();
    }

    abrirRol(tag: RolAccesoFilterDTO) {
        const componente = new PedidoVentaDTO;
        componente.llaveTabla = tag.codigo;
        componente.plantilla = tag.plantilla;
        this.dialog.open(FormComponent, documentFormDialogConfig(componente));
    }

    buscartags() {
        this._contactsService.searchTagsById(this.data.key)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (value) => this.tags.set(value),
                error: () => { }
            });
    }

}


