import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import { IntercambioEnvioDTO, IntercambioPerfilSalidaDTO } from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-envios',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './envios.component.html',
})
export class EnviosComponent implements OnInit {
    private service = inject(IntercambioService);
    private notificationCenter = inject(NotificationCenterService);

    envios = signal<IntercambioEnvioDTO[]>([]);
    perfiles = signal<IntercambioPerfilSalidaDTO[]>([]);
    detalle = signal<IntercambioEnvioDTO | null>(null);
    cargando = signal(false);
    cargandoDetalle = signal(false);
    enviando = signal(false);
    reenviando = signal(false);
    mostrarFormulario = signal(false);

    filtro = { texto: '', estado: '' };
    envio = { perfil: '', documento: '', correoDestino: '', asunto: '' };

    ngOnInit(): void {
        this.cargar();
        this.service.listarPerfilesSalida().subscribe({
            next: (res) => this.perfiles.set((res ?? []).filter((p) => p.estado === 'A')),
            error: () => { },
        });
    }

    cargar(): void {
        this.cargando.set(true);
        const filtro: { texto?: string; estado?: string } = {};
        if (this.filtro.texto && this.filtro.texto.trim()) {
            filtro.texto = this.filtro.texto.trim();
        }
        if (this.filtro.estado) {
            filtro.estado = this.filtro.estado;
        }
        this.service.listarEnvios(filtro)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.envios.set(res ?? []),
                error: () => { },
            });
    }

    limpiarFiltros(): void {
        this.filtro = { texto: '', estado: '' };
        this.cargar();
    }

    nuevoEnvio(): void {
        this.envio = { perfil: '', documento: '', correoDestino: '', asunto: '' };
        this.mostrarFormulario.set(!this.mostrarFormulario());
    }

    alCambiarPerfil(): void {
        const perfil = this.perfiles().find((p) => p.llaveTabla === this.envio.perfil);
        if (perfil) {
            this.envio.correoDestino = perfil.correoDestino ?? '';
        }
    }

    enviar(): void {
        if (this.enviando()) {
            return;
        }
        if (!this.envio.perfil) {
            this.notificationCenter.warn('Datos incompletos', 'Seleccione un perfil de salida');
            return;
        }
        if (!this.envio.documento || !this.envio.documento.trim()) {
            this.notificationCenter.warn('Datos incompletos', 'Indique la llave del documento a enviar');
            return;
        }
        this.enviando.set(true);
        const correoDestino = this.envio.correoDestino && this.envio.correoDestino.trim() ? this.envio.correoDestino.trim() : undefined;
        const asunto = this.envio.asunto && this.envio.asunto.trim() ? this.envio.asunto.trim() : undefined;
        this.service.enviar({
            perfil: this.envio.perfil,
            documento: this.envio.documento.trim(),
            correoDestino,
            asunto,
        })
            .pipe(finalize(() => this.enviando.set(false)))
            .subscribe({
                next: (res) => {
                    this.notificationCenter.success('Envío realizado',
                        'El documento se envió a ' + (res.correoDestino || 'el destinatario'));
                    this.mostrarFormulario.set(false);
                    this.cargar();
                    if (res.llaveTabla) {
                        this.verDetalle(res);
                    }
                },
                error: () => this.cargar(),
            });
    }

    verDetalle(item: IntercambioEnvioDTO): void {
        if (!item.llaveTabla) {
            return;
        }
        this.cargandoDetalle.set(true);
        this.service.obtenerEnvio(item.llaveTabla)
            .pipe(finalize(() => this.cargandoDetalle.set(false)))
            .subscribe({
                next: (res) => this.detalle.set(res),
                error: () => { },
            });
    }

    cerrarDetalle(): void {
        this.detalle.set(null);
    }

    reenviar(item: IntercambioEnvioDTO): void {
        if (!item.llaveTabla || this.reenviando()) {
            return;
        }
        this.notificationCenter.confirm('Reenviar correo', '¿Desea reenviar el XML de este envío?').then((ok) => {
            if (!ok || !item.llaveTabla) {
                return;
            }
            this.reenviando.set(true);
            this.service.reenviar(item.llaveTabla)
                .pipe(finalize(() => this.reenviando.set(false)))
                .subscribe({
                    next: () => {
                        this.notificationCenter.success('Reenvío realizado', 'El correo se reenvió correctamente');
                        this.cargar();
                        const actual = this.detalle();
                        if (actual && actual.llaveTabla === item.llaveTabla) {
                            this.verDetalle(item);
                        }
                    },
                    error: () => this.cargar(),
                });
        });
    }

    estadoClase(estado?: string): string {
        switch (estado) {
            case 'ENVIADO':
                return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
            case 'ERROR':
                return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            case 'PENDIENTE':
                return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
            default:
                return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
        }
    }
}
