import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import { IntercambioConversionDTO, IntercambioIdentidadDTO } from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-configuracion',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './configuracion.component.html',
})
export class ConfiguracionComponent implements OnInit {
    private service = inject(IntercambioService);
    private notificationCenter = inject(NotificationCenterService);

    private readonly identidadVacia = (): IntercambioIdentidadDTO => ({
        codigo: '',
        identificador: '',
        nombre: '',
        correo: '',
    });

    identidad = signal<IntercambioIdentidadDTO | null>(null);
    formulario: IntercambioIdentidadDTO = this.identidadVacia();
    cargandoIdentidad = signal(false);
    guardandoIdentidad = signal(false);

    conversiones = signal<IntercambioConversionDTO[]>([]);
    cargandoConversiones = signal(false);
    filtroConversion = { texto: '', estado: '' };

    ngOnInit(): void {
        this.cargarIdentidad();
        this.cargarConversiones();
    }

    cargarIdentidad(): void {
        this.cargandoIdentidad.set(true);
        this.service.obtenerIdentidad()
            .pipe(finalize(() => this.cargandoIdentidad.set(false)))
            .subscribe({
                next: (res) => {
                    this.identidad.set(res);
                    this.formulario = res ? { ...res } : this.identidadVacia();
                },
                error: () => this.identidad.set(null),
            });
    }

    guardarIdentidad(): void {
        if (this.guardandoIdentidad()) {
            return;
        }
        this.guardandoIdentidad.set(true);
        const request: IntercambioIdentidadDTO = {
            llaveTabla: this.formulario.llaveTabla,
            codigo: (this.formulario.codigo ?? '').trim(),
            identificador: (this.formulario.identificador ?? '').trim() || undefined,
            nombre: (this.formulario.nombre ?? '').trim(),
            correo: (this.formulario.correo ?? '').trim().toLowerCase() || undefined,
        };
        this.service.guardarIdentidad(request)
            .pipe(finalize(() => this.guardandoIdentidad.set(false)))
            .subscribe({
                next: (res) => {
                    this.identidad.set(res);
                    this.formulario = res ? { ...res } : request;
                    this.notificationCenter.success('Identidad guardada', 'La identidad de intercambio se guardó correctamente');
                },
                error: () => { },
            });
    }

    cargarConversiones(): void {
        this.cargandoConversiones.set(true);
        const filtro: { texto?: string; estado?: string } = {};
        if (this.filtroConversion.texto && this.filtroConversion.texto.trim()) {
            filtro.texto = this.filtroConversion.texto.trim();
        }
        if (this.filtroConversion.estado) {
            filtro.estado = this.filtroConversion.estado;
        }
        this.service.listarConversiones(filtro)
            .pipe(finalize(() => this.cargandoConversiones.set(false)))
            .subscribe({
                next: (res) => this.conversiones.set(res ?? []),
                error: () => { },
            });
    }

    limpiarFiltrosConversion(): void {
        this.filtroConversion = { texto: '', estado: '' };
        this.cargarConversiones();
    }

    estadoConversionClase(estado?: string): string {
        switch (estado) {
            case 'CONVERTIDO':
                return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
            case 'ERROR':
                return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            default:
                return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
        }
    }
}
