import { Component, ChangeDetectionStrategy, inject, signal, computed, DestroyRef, OnInit } from '@angular/core';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';

import { FormComponent } from 'app/document/form/form.component';
import { documentFormDialogConfig } from 'app/document/form/document-form.dialog';
import { PedidoVentaDTO } from 'app/document/document.types';
import { MatIcon } from '@angular/material/icon';
import { UsersService } from 'app/users/business/users.services';
import { ChangePictureComponent } from 'app/layout/change-picture/change-picture.component';
import { UsuarioDTO } from 'app/users/domain/UsuarioDTO';
import { RolAccesoFilterDTO } from 'app/authentication/domain/RolAccesoFilterDTO';
import { LayoutService } from 'app/layout/layout.service';
import { PropertyService } from 'app/configuration/configuracion.api';
import { PropiedadDTO } from 'app/shared/shared.domain';

@Component({
    selector: 'contacts-details',
    templateUrl: 'detail-person.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatIcon, ChangePictureComponent]
})
export class ContactsDetailsComponent implements OnInit {
    private _contactsService = inject(UsersService);
    private propertyService = inject(PropertyService);
    data = inject<{ key: string }>(MAT_DIALOG_DATA);
    private dialogRef = inject<MatDialogRef<ContactsDetailsComponent>>(MatDialogRef);
    private readonly layoutService = inject(LayoutService);
    private dialog = inject(MatDialog);
    private destroyRef = inject(DestroyRef);

    contact = toSignal(
        this._contactsService.getContactById(this.data.key),
        { initialValue: new UsuarioDTO() }
    );

    isSameUser = computed(() => {
        const c = this.contact();
        return this.layoutService.user().llaveTabla === c.llaveTabla;
    });

    tags = signal<RolAccesoFilterDTO[]>([]);
    propiedades = signal<PropiedadDTO[]>([]);
    cargandoPropiedades = signal(true);
    errorPropiedades = signal(false);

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


