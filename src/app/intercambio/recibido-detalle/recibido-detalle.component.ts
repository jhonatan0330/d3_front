import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import {
    IntercambioAdjuntoDTO,
    IntercambioConversionDTO,
    IntercambioMapeoDTO,
    IntercambioRecibidoDTO,
} from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-recibido-detalle',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './recibido-detalle.component.html',
})
export class RecibidoDetalleComponent implements OnInit {
    private service = inject(IntercambioService);
    private route = inject(ActivatedRoute);
    private notificationCenter = inject(NotificationCenterService);
    private destroyRef = inject(DestroyRef);

    recibido = signal<IntercambioRecibidoDTO | null>(null);
    conversiones = signal<IntercambioConversionDTO[]>([]);
    mapeos = signal<IntercambioMapeoDTO[]>([]);
    cargando = signal(false);
    convirtiendo = signal(false);
    enviandoAcuse = signal(false);
    verXml = signal(false);
    mapeoSeleccionado = '';
    mensajeAcuse = '';
    id = '';

    ngOnInit(): void {
        this.service.listarMapeos({ estado: 'A' }).subscribe({
            next: (res) => this.mapeos.set(res ?? []),
            error: () => { },
        });
        this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const id = params.get('id');
            if (!id) {
                return;
            }
            this.id = id;
            this.mapeoSeleccionado = '';
            this.mensajeAcuse = '';
            this.verXml.set(false);
            this.cargar();
        });
    }

    cargar(): void {
        if (!this.id) {
            return;
        }
        this.cargando.set(true);
        this.service.obtenerRecibido(this.id)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.recibido.set(res),
                error: () => this.recibido.set(null),
            });
        this.service.listarConversiones({ recibido: this.id }).subscribe({
            next: (res) => this.conversiones.set(res ?? []),
            error: () => this.conversiones.set([]),
        });
    }

    mapeosElegibles(): IntercambioMapeoDTO[] {
        const item = this.recibido();
        if (!item) {
            return [];
        }
        return this.mapeos().filter((m) => m.tipoDocumento === item.tipoDocumento
            && (m.emisor === item.emisorCodigo || m.emisor === '*' || !m.emisor));
    }

    convertir(): void {
        if (!this.id || this.convirtiendo()) {
            return;
        }
        this.convirtiendo.set(true);
        const request = this.mapeoSeleccionado ? { mapeo: this.mapeoSeleccionado } : {};
        this.service.convertirRecibido(this.id, request)
            .pipe(finalize(() => this.convirtiendo.set(false)))
            .subscribe({
                next: (conversion) => {
                    this.notificationCenter.success('Conversión exitosa',
                        'Documento generado: ' + (conversion.nombreDocumento || conversion.documento || ''));
                    this.cargar();
                },
                error: () => this.cargar(),
            });
    }

    enviarAcuse(): void {
        if (!this.id || this.enviandoAcuse()) {
            return;
        }
        this.enviandoAcuse.set(true);
        const mensaje = this.mensajeAcuse && this.mensajeAcuse.trim() ? this.mensajeAcuse.trim() : undefined;
        this.service.enviarAcuse(this.id, { mensaje })
            .pipe(finalize(() => this.enviandoAcuse.set(false)))
            .subscribe({
                next: () => {
                    this.notificationCenter.success('Acuse enviado', 'Se envió el acuse de recibo al emisor');
                    this.mensajeAcuse = '';
                },
                error: () => { },
            });
    }

    toggleXml(): void {
        this.verXml.set(!this.verXml());
    }

    estadoClase(estado?: string): string {
        switch (estado) {
            case 'RECIBIDO':
                return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
            case 'CONVERTIDO':
                return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
            case 'RECHAZADO':
                return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            case 'ERROR':
                return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            default:
                return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
        }
    }

    tamanoAdjunto(adjunto: IntercambioAdjuntoDTO): string {
        const contenido = (adjunto.contenido ?? '').replace(/\s/g, '');
        if (!contenido) {
            return '0 B';
        }
        const bytes = Math.floor((contenido.length * 3) / 4);
        if (bytes < 1024) {
            return bytes + ' B';
        }
        if (bytes < 1024 * 1024) {
            return (bytes / 1024).toFixed(1) + ' KB';
        }
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }
}
