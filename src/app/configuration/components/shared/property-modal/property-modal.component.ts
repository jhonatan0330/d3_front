import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { PropiedadCampoDTO, PropiedadDTO, PropiedadValorDefinidoDTO, RelacionInternaDTO, RelacionInternaFilterDTO } from 'app/shared/shared.domain';
import { PropertyService } from 'app/configuration/configuracion.api';
import { PropertyLookupService } from 'app/configuration/property-lookup.service';
import { PropertyRelationsComponent } from '../property-relations/property-relations.component';
import { UserSelectorComponent } from '../user-selector/user-selector.component';
import { RolAccesoFilterDTO } from 'app/authentication/domain/RolAccesoFilterDTO';
import { DialogDragHandleDirective } from '../dialog-drag-handle.directive';

interface ModalData {
    propiedad?: PropiedadCampoDTO;
    propiedadId?: string;
    tipoOrigen?: string;
    origenCategoria?: string;
    campoKey?: string;
    soloLectura?: boolean;
}

@Component({
    selector: 'app-property-modal',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatDialogModule,
        MatIconModule,
        MatSelectModule,
        MatFormFieldModule,
        MatInputModule,
        MatAutocompleteModule,
        PropertyRelationsComponent,
        UserSelectorComponent,
        DialogDragHandleDirective,
    ],
    templateUrl: './property-modal.component.html',
})
export class PropertyModalComponent implements OnInit {
    private propertyService = inject(PropertyService);
    private lookupService = inject(PropertyLookupService);
    public dialogRef = inject<MatDialogRef<PropertyModalComponent>>(MatDialogRef);
    public data = inject<ModalData>(MAT_DIALOG_DATA);

    propiedad: PropiedadCampoDTO = new PropiedadCampoDTO();
    propiedadValores: PropiedadValorDefinidoDTO[] = [];
    propiedadValoresFiltrados: PropiedadValorDefinidoDTO[] = [];
    propiedadValorTexto: string = '';
    roles = signal<RolAccesoFilterDTO[]>([]);
    def: PropiedadValorDefinidoDTO | null = null;
    mostrarCamposUsuario = false;
    mostrarCamposRol = false;
    cargando = signal(false);
    inicializando = signal(false);
    modificado = signal(false);
    esEdicion = false;
    soloLectura = false;

    private valoresCargados = false;
    private propiedadCargada = false;

    ngOnInit(): void {
        this.soloLectura = !!this.data.soloLectura;
        const contexto = this.data.propiedad
            ? { ...this.data.propiedad }
            : new PropiedadCampoDTO();

        const propiedadId = this.data.propiedadId || contexto.llaveTabla || null;

        this.propiedad = new PropiedadCampoDTO();
        this.propiedad.campo = this.data.campoKey || contexto.campo || '';
        this.propiedad.tipo = this.data.tipoOrigen || contexto.tipo || '';
        this.propiedad.estado = 'A';

        if (propiedadId) {
            this.esEdicion = true;
            this.propiedad.llaveTabla = propiedadId;
            this.inicializando.set(true);
            this.loadPropiedad(propiedadId);
        } else {
            this.propiedadCargada = true;
            this.inicializando.set(false);
            this.loadPropertyValues();
        }
        this.loadRoles();
    }

    loadPropiedad(id: string): void {
        this.propertyService.getPropertyById(id).subscribe({
            next: (prop) => {
                this.applyServerPropiedad(prop);
                this.propiedadCargada = true;
                this.loadPropertyValues();
                this.actualizarEstadoInicial();
                this.aplicarSeleccion();
            },
            error: () => {
                this.propiedadCargada = true;
                this.loadPropertyValues();
                this.actualizarEstadoInicial();
                this.aplicarSeleccion();
            }
        });
    }

    private actualizarEstadoInicial(): void {
        this.inicializando.set(!(this.propiedadCargada && this.valoresCargados));
    }

    private applyServerPropiedad(prop: PropiedadDTO): void {
        const pc = new PropiedadCampoDTO();
        pc.llaveTabla = prop.llaveTabla;
        pc.estado = prop.estado || 'A';
        pc.campo = this.data.campoKey || prop.campo || '';
        pc.tipo = this.data.tipoOrigen || prop.tipo || '';
        pc.propiedadValor = prop.propiedadValor || '';
        pc.nombre = prop.nombre || '';
        pc.key = prop.key || '';
        pc.valor = prop.valor || '';
        pc.texto = prop.texto || '';
        pc.codigo = prop.codigo || '';
        pc.motivo = prop.motivo || '';
        pc.relaciones = prop.relaciones || 0;
        pc.imagen = prop.imagen || '';
        pc.rol = prop.rol || '';
        pc.rolNombre = prop.rolNombre || '';
        pc.rolExcluyente = prop.rolExcluyente || '';
        pc.rolExcluyenteNombre = prop.rolExcluyenteNombre || '';
        pc.usuario = prop.usuario || '';
        pc.usuarioNombre = prop.usuarioNombre || '';
        pc.usuarioExcluyente = prop.usuarioExcluyente || '';
        pc.usuarioExcluyenteNombre = prop.usuarioExcluyenteNombre || '';
        this.mostrarCamposUsuario = !!(pc.usuario || pc.usuarioExcluyente);
        this.mostrarCamposRol = !!(pc.rol || pc.rolExcluyente);
        pc.fechaInicial = this.toDateTimeLocal(prop.fechaInicial);
        pc.fechaFinal = this.toDateTimeLocal(prop.fechaFinal);
        pc.bloqueo = prop.bloqueo || '';
        pc.fechaDefinicion = prop.fechaDefinicion || null;
        pc.fechaImplementacion = prop.fechaImplementacion || null;
        this.propiedad = pc;
    }

    private toDateTimeLocal(value?: string | null | Date): string {
        if (!value) return '';
        if (value instanceof Date) {
            if (Number.isNaN(value.getTime())) return '';
            const year = value.getFullYear();
            const month = String(value.getMonth() + 1).padStart(2, '0');
            const day = String(value.getDate()).padStart(2, '0');
            const hours = String(value.getHours()).padStart(2, '0');
            const minutes = String(value.getMinutes()).padStart(2, '0');
            return `${year}-${month}-${day}T${hours}:${minutes}`;
        }
        const match = /^(\d{4})-(\d{2})-(\d{2})[@T ](\d{2}):(\d{2})/.exec(value);
        if (!match) return '';
        return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`;
    }

    private toServerDate(value?: string | null): string {
        if (!value) return '';
        const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
        if (!match) return value;
        return `${match[1]}-${match[2]}-${match[3]}@${match[4]}:${match[5]}:00.000-0500`;
    }

    loadPropertyValues(): void {
        this.lookupService.getByOrigen(this.propiedad.tipo, this.data.origenCategoria).subscribe({
            next: (vals) => {
                this.propiedadValores = vals;
                this.propiedadValoresFiltrados = [...vals];
                this.valoresCargados = true;
                this.actualizarEstadoInicial();
                this.aplicarSeleccion();
            },
            error: () => {
                this.valoresCargados = true;
                this.actualizarEstadoInicial();
                this.aplicarSeleccion();
            }
        });
    }

    private aplicarSeleccion(): void {
        if (!this.valoresCargados || !this.propiedadCargada) return;
        if (this.propiedad.propiedadValor) {
            const valor = this.propiedad.propiedadValor;
            const pv = this.propiedadValores.find(p =>
                p.llaveTabla === valor ||
                p.codigo === valor ||
                p.nombre === valor
            );
            if (pv) {
                this.propiedadValorTexto = this.displayPropiedadValor(pv);
                this.propiedad.propiedadValor = pv.llaveTabla;
            }
            this.onPropiedadValorChange(pv?.llaveTabla || this.propiedad.propiedadValor);
        }
    }

    displayPropiedadValor(pv: PropiedadValorDefinidoDTO | string | null): string {
        if (!pv) return '';
        if (typeof pv === 'string') return pv;
        return `${pv.codigo} - ${pv.nombre}`;
    }

    onPropiedadValorTextoChange(texto: string | PropiedadValorDefinidoDTO | null): void {
        if (typeof texto !== 'string') {
            this.propiedadValoresFiltrados = [...this.propiedadValores];
            return;
        }
        const t = texto.trim().toLowerCase();
        this.propiedadValoresFiltrados = t
            ? this.propiedadValores.filter(pv =>
                (pv.codigo || '').toLowerCase().includes(t) ||
                (pv.nombre || '').toLowerCase().includes(t))
            : [...this.propiedadValores];
        const seleccion = this.propiedadValores.find(p => p.llaveTabla === this.propiedad.propiedadValor);
        if (!seleccion || this.displayPropiedadValor(seleccion) !== texto.trim()) {
            this.propiedad.propiedadValor = '';
            this.def = null;
        }
    }

    onPropiedadValorOption(event: MatAutocompleteSelectedEvent): void {
        const pv = event.option.value as PropiedadValorDefinidoDTO;
        if (!pv) return;
        this.propiedad.propiedadValor = pv.llaveTabla;
        this.propiedadValorTexto = this.displayPropiedadValor(pv);
        this.onPropiedadValorChange(pv.llaveTabla);
        this.modificado.set(true);
    }

    onUsuarioChange(campo: 'usuario' | 'usuarioExcluyente', valor: string): void {
        this.propiedad[campo] = valor;
        this.modificado.set(true);
    }

    onPropiedadValorChange(llave: string): void {
        this.def = this.propiedadValores.find(p => p.llaveTabla === llave) || null;
    }

    loadRoles(): void {
        this.lookupService.getRoles().subscribe({
            next: (roles) => this.roles.set(roles),
            error: () => {}
        });
    }

    habilitarCamposUsuario(): void {
        this.mostrarCamposUsuario = true;
    }

    habilitarCamposRol(): void {
        this.mostrarCamposRol = true;
        this.loadRoles();
    }

    onSubmit(): void {
        if (this.soloLectura) return;
        this.cargando.set(true);

        const payload: PropiedadCampoDTO = {
            ...this.propiedad,
            fechaInicial: this.toServerDate(this.propiedad.fechaInicial),
            fechaFinal: this.toServerDate(this.propiedad.fechaFinal),
        };

        const request$ = this.propiedad.llaveTabla
            ? this.propertyService.updateProperty(payload)
            : this.propertyService.createProperty(payload);

        request$.subscribe({
            next: (result) => {
                this.cargando.set(false);
                this.propiedad.codigo = result?.codigo ?? this.propiedad.codigo;
                this.dialogRef.close(this.propiedad);
            },
            error: () => {
                this.cargando.set(false);
            }
        });
    }
}
