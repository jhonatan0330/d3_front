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
    IntercambioMapeoCampoDTO,
    IntercambioMapeoDTO,
    IntercambioPlantillaDTO,
    IntercambioSocioDTO,
} from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-mapeo-editor',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './mapeo-editor.component.html',
})
export class MapeoEditorComponent implements OnInit {
    private service = inject(IntercambioService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private notificationCenter = inject(NotificationCenterService);
    private destroyRef = inject(DestroyRef);

    private readonly mapeoVacio = (): IntercambioMapeoDTO => ({
        nombre: '',
        emisor: '*',
        tipoDocumento: '',
        plantilla: '',
        autoConvertir: false,
        campos: [],
    });

    private readonly reglaVacia = (orden: number): IntercambioMapeoCampoDTO => ({
        campo: '',
        tipo: 'DIRECTO',
        origen: '',
        orden,
    });

    esNuevo = signal(true);
    cargando = signal(false);
    guardando = signal(false);
    plantillas = signal<IntercambioPlantillaDTO[]>([]);
    camposDestino = signal<IntercambioCampoDTO[]>([]);
    socios = signal<IntercambioSocioDTO[]>([]);
    mapeo: IntercambioMapeoDTO = this.mapeoVacio();

    readonly tiposRegla: { valor: string; etiqueta: string }[] = [
        { valor: 'DIRECTO', etiqueta: 'Directo - copia el valor del XML' },
        { valor: 'CONSTANTE', etiqueta: 'Constante - valor fijo' },
        { valor: 'DEFECTO', etiqueta: 'Defecto - valor si el origen viene vacío' },
        { valor: 'MAPA', etiqueta: 'Mapa - equivalencias valor XML = valor destino' },
        { valor: 'FECHA', etiqueta: 'Fecha - interpreta fecha con formato' },
        { valor: 'NUMERO', etiqueta: 'Número - interpreta número con formato' },
        { valor: 'DETALLE', etiqueta: 'Detalle - ítems/productos del XML' },
    ];

    ngOnInit(): void {
        this.service.listarPlantillas().subscribe({
            next: (res) => this.plantillas.set(res ?? []),
            error: () => { },
        });
        this.service.listarSocios({}).subscribe({
            next: (res) => this.socios.set(res ?? []),
            error: () => { },
        });
        this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const id = params.get('id');
            if (id) {
                this.esNuevo.set(false);
                this.cargarMapeo(id);
            } else {
                this.esNuevo.set(true);
                this.mapeo = this.mapeoVacio();
                this.camposDestino.set([]);
            }
        });
    }

    private cargarMapeo(id: string): void {
        this.cargando.set(true);
        this.service.obtenerMapeo(id)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => {
                    this.mapeo = {
                        ...res,
                        emisor: res.emisor || '*',
                        autoConvertir: !!res.autoConvertir,
                        campos: (res.campos ?? []).map((c, i) => ({ ...c, orden: c.orden ?? i + 1 })),
                    };
                    if (res.plantilla) {
                        this.cargarCamposDestino(res.plantilla);
                    }
                },
                error: () => { },
            });
    }

    cargarCamposDestino(plantilla: string): void {
        this.camposDestino.set([]);
        if (!plantilla) {
            return;
        }
        this.service.listarCamposPlantilla(plantilla).subscribe({
            next: (res) => this.camposDestino.set(res ?? []),
            error: () => { },
        });
    }

    alCambiarPlantilla(plantilla: string): void {
        this.mapeo.plantilla = plantilla;
        this.cargarCamposDestino(plantilla);
    }

    existeDestino(campo?: string): boolean {
        if (!campo) {
            return true;
        }
        return this.camposDestino().some((c) => c.codigo === campo);
    }

    tipoDestino(campo?: string): string {
        const encontrado = this.camposDestino().find((c) => c.codigo === campo);
        return encontrado?.tipo || '';
    }

    agregarRegla(): void {
        if (!this.mapeo.campos) {
            this.mapeo.campos = [];
        }
        this.mapeo.campos.push(this.reglaVacia(this.mapeo.campos.length + 1));
    }

    quitarRegla(index: number): void {
        if (!this.mapeo.campos) {
            return;
        }
        this.mapeo.campos.splice(index, 1);
        this.mapeo.campos.forEach((c, i) => c.orden = i + 1);
    }

    guardar(): void {
        if (this.guardando()) {
            return;
        }
        this.guardando.set(true);
        const request: IntercambioMapeoDTO = {
            ...this.mapeo,
            nombre: (this.mapeo.nombre ?? '').trim(),
            emisor: (this.mapeo.emisor ?? '').trim() || '*',
            tipoDocumento: (this.mapeo.tipoDocumento ?? '').trim(),
            autoConvertir: !!this.mapeo.autoConvertir,
            campos: (this.mapeo.campos ?? []).map((c, i) => this.limpiarRegla(c, i + 1)),
        };
        this.service.guardarMapeo(request)
            .pipe(finalize(() => this.guardando.set(false)))
            .subscribe({
                next: () => {
                    this.notificationCenter.success('Mapeo guardado', 'El mapeo se guardó correctamente');
                    this.router.navigate(['/intercambio/mapeos']);
                },
                error: () => { },
            });
    }

    private limpiarRegla(c: IntercambioMapeoCampoDTO, orden: number): IntercambioMapeoCampoDTO {
        const tipo = (c.tipo || 'DIRECTO').toUpperCase();
        const regla: IntercambioMapeoCampoDTO = {
            llaveTabla: c.llaveTabla,
            campo: (c.campo ?? '').trim(),
            tipo,
            orden,
        };
        if (tipo !== 'CONSTANTE') {
            regla.origen = (c.origen ?? '').trim() || undefined;
        }
        if (tipo === 'CONSTANTE') {
            regla.constante = c.constante ?? '';
        }
        if (tipo === 'DEFECTO' || tipo === 'MAPA') {
            regla.defecto = c.defecto && c.defecto.length > 0 ? c.defecto : undefined;
        }
        if (tipo === 'MAPA') {
            regla.mapa = c.mapa && c.mapa.length > 0 ? c.mapa : undefined;
        }
        if (tipo === 'FECHA' || tipo === 'NUMERO') {
            regla.formato = (c.formato ?? '').trim() || undefined;
        }
        if (tipo === 'DETALLE') {
            regla.parametros = (c.parametros ?? '').trim() || undefined;
        }
        return regla;
    }
}
