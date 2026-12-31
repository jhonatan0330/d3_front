import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import {
    IntercambioCampoDTO,
    IntercambioPerfilSalidaCampoDTO,
    IntercambioPerfilSalidaDTO,
    IntercambioPlantillaDTO,
} from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-perfil-salida-editor',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './perfil-salida-editor.component.html',
})
export class PerfilSalidaEditorComponent implements OnInit {
    private service = inject(IntercambioService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private notificationCenter = inject(NotificationCenterService);
    private destroyRef = inject(DestroyRef);

    private readonly perfilVacio = (): IntercambioPerfilSalidaDTO => ({
        nombre: '',
        plantilla: '',
        tipoDocumento: '',
        autoEnvio: false,
        estadoEnvio: '',
        correoDestino: '',
        campos: [],
    });

    private readonly campoVacio = (orden: number): IntercambioPerfilSalidaCampoDTO => ({
        campo: '',
        codigo: '',
        etiqueta: '',
        tipo: 'T',
        orden,
    });

    esNuevo = signal(true);
    cargando = signal(false);
    guardando = signal(false);
    guardandoOk = signal(false);
    plantillas = signal<IntercambioPlantillaDTO[]>([]);
    camposPlantilla = signal<IntercambioCampoDTO[]>([]);
    perfil: IntercambioPerfilSalidaDTO = this.perfilVacio();

    readonly camposEspeciales: { valor: string; etiqueta: string }[] = [
        { valor: '@codigo', etiqueta: 'Código / nombre del documento' },
        { valor: '@fecha', etiqueta: 'Fecha del documento' },
        { valor: '@descripcion', etiqueta: 'Descripción' },
        { valor: '@estado', etiqueta: 'Estado del expediente' },
        { valor: '@total', etiqueta: 'Valor total' },
        { valor: '@saldo', etiqueta: 'Saldo' },
        { valor: '@documento', etiqueta: 'Llave del documento' },
        { valor: '@plantilla', etiqueta: 'Plantilla' },
    ];

    readonly tiposCampo: { valor: string; etiqueta: string }[] = [
        { valor: 'T', etiqueta: 'T - Texto' },
        { valor: 'N', etiqueta: 'N - Número' },
        { valor: 'F', etiqueta: 'F - Fecha' },
        { valor: 'Z', etiqueta: 'Z - Proceso' },
        { valor: 'G', etiqueta: 'G - Configuración' },
        { valor: 'J', etiqueta: 'J - Detalle (productos)' },
    ];

    ngOnInit(): void {
        this.service.listarPlantillas().subscribe({
            next: (res) => this.plantillas.set(res ?? []),
            error: () => { },
        });
        this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const id = params.get('id');
            if (id) {
                this.esNuevo.set(false);
                this.cargarPerfil(id);
            } else {
                this.esNuevo.set(true);
                this.perfil = this.perfilVacio();
                this.camposPlantilla.set([]);
            }
        });
    }

    private cargarPerfil(id: string): void {
        this.cargando.set(true);
        this.service.obtenerPerfilSalida(id)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => {
                    this.perfil = {
                        ...res,
                        autoEnvio: !!res.autoEnvio,
                        campos: (res.campos ?? []).map((c, i) => ({ ...c, orden: c.orden ?? i + 1 })),
                    };
                    if (res.plantilla) {
                        this.cargarCamposPlantilla(res.plantilla);
                    }
                },
                error: () => { },
            });
    }

    cargarCamposPlantilla(plantilla: string): void {
        this.camposPlantilla.set([]);
        if (!plantilla) {
            return;
        }
        this.service.listarCamposPlantilla(plantilla).subscribe({
            next: (res) => this.camposPlantilla.set(res ?? []),
            error: () => { },
        });
    }

    alCambiarPlantilla(plantilla: string): void {
        this.perfil.plantilla = plantilla;
        this.cargarCamposPlantilla(plantilla);
    }

    alCambiarCampo(fila: IntercambioPerfilSalidaCampoDTO): void {
        const valor = (fila.campo ?? '').trim();
        if (!valor) {
            return;
        }
        const campo = this.camposPlantilla().find((c) => c.codigo === valor);
        if (campo && campo.tipo) {
            fila.tipo = campo.tipo;
        }
        if (!fila.codigo || !fila.codigo.trim()) {
            fila.codigo = valor.replace(/^@/, '').replace(/\./g, '').toLowerCase();
        }
        if (!fila.etiqueta || !fila.etiqueta.trim()) {
            const especial = this.camposEspeciales.find((e) => e.valor === valor);
            fila.etiqueta = especial ? especial.etiqueta : (campo?.etiqueta ?? valor);
        }
    }

    agregarCampo(): void {
        if (!this.perfil.campos) {
            this.perfil.campos = [];
        }
        this.perfil.campos.push(this.campoVacio(this.perfil.campos.length + 1));
    }

    quitarCampo(index: number): void {
        if (!this.perfil.campos) {
            return;
        }
        this.perfil.campos.splice(index, 1);
        this.perfil.campos.forEach((c, i) => c.orden = i + 1);
    }

    guardar(): void {
        if (this.guardando()) {
            return;
        }
        this.guardando.set(true);
        this.guardandoOk.set(false);
        const request: IntercambioPerfilSalidaDTO = {
            ...this.perfil,
            nombre: (this.perfil.nombre ?? '').trim(),
            tipoDocumento: (this.perfil.tipoDocumento ?? '').trim(),
            estadoEnvio: (this.perfil.estadoEnvio ?? '').trim() || undefined,
            correoDestino: (this.perfil.correoDestino ?? '').trim() || undefined,
            campos: (this.perfil.campos ?? []).map((c, i) => ({
                ...c,
                campo: (c.campo ?? '').trim(),
                codigo: (c.codigo ?? '').trim(),
                etiqueta: (c.etiqueta ?? '').trim() || undefined,
                orden: i + 1,
                codigoProducto: (c.codigoProducto ?? '').trim() || undefined,
                codigoCantidad: (c.codigoCantidad ?? '').trim() || undefined,
                codigoValorUnitario: (c.codigoValorUnitario ?? '').trim() || undefined,
                codigoValorTotal: (c.codigoValorTotal ?? '').trim() || undefined,
            })),
        };
        this.service.guardarPerfilSalida(request)
            .pipe(finalize(() => this.guardando.set(false)))
            .subscribe({
                next: () => {
                    this.guardandoOk.set(true);
                    this.notificationCenter.success('Perfil guardado', 'El perfil de salida se guardó correctamente');
                    this.router.navigate(['/intercambio/perfiles-salida']);
                },
                error: () => { },
            });
    }
}
