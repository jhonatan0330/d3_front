import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import { IntercambioRecepcionDTO, IntercambioRecibidoDTO } from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-bandeja-recibidos',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './bandeja-recibidos.component.html',
})
export class BandejaRecibidosComponent implements OnInit {
    private service = inject(IntercambioService);
    private router = inject(Router);
    private notificationCenter = inject(NotificationCenterService);

    recibidos = signal<IntercambioRecibidoDTO[]>([]);
    cargando = signal(false);
    subiendo = signal(false);
    recibiendo = signal(false);

    filtro = { texto: '', estado: '' };

    ngOnInit(): void {
        this.cargar();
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
        this.service.listarRecibidos(filtro)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.recibidos.set(res ?? []),
                error: () => { },
            });
    }

    limpiarFiltros(): void {
        this.filtro = { texto: '', estado: '' };
        this.cargar();
    }

    verDetalle(item: IntercambioRecibidoDTO): void {
        if (item.llaveTabla) {
            this.router.navigate(['/intercambio/bandeja', item.llaveTabla]);
        }
    }

    seleccionarArchivo(input: HTMLInputElement): void {
        input.click();
    }

    subirArchivo(event: Event): void {
        const input = event.target as HTMLInputElement;
        const archivo = input.files && input.files.length > 0 ? input.files[0] : null;
        if (!archivo) {
            return;
        }
        if (archivo.size > 10 * 1024 * 1024) {
            this.notificationCenter.error('Archivo demasiado grande', 'El XML no puede superar 10 MiB');
            input.value = '';
            return;
        }
        const lector = new FileReader();
        lector.onload = () => {
            const contenido = String(lector.result ?? '');
            input.value = '';
            this.subirXml(contenido, archivo.name);
        };
        lector.onerror = () => {
            input.value = '';
            this.notificationCenter.error('Error', 'No fue posible leer el archivo seleccionado');
        };
        lector.readAsText(archivo);
    }

    private subirXml(xml: string, nombreArchivo: string): void {
        this.subiendo.set(true);
        this.service.subirRecibido({ xml })
            .pipe(finalize(() => this.subiendo.set(false)))
            .subscribe({
                next: (recibido) => {
                    if (!recibido) {
                        this.cargar();
                        return;
                    }
                    if (recibido.estado === 'RECHAZADO') {
                        this.notificationCenter.warn('XML rechazado', recibido.motivo || 'El archivo no pasó la validación');
                    } else if (recibido.duplicado) {
                        this.notificationCenter.info('XML duplicado', 'El mensaje ya había sido recibido. Se abrió el registro existente.');
                    } else {
                        this.notificationCenter.success('XML recibido', 'Archivo ' + nombreArchivo + ' cargado correctamente');
                    }
                    this.cargar();
                    if (recibido.llaveTabla) {
                        this.router.navigate(['/intercambio/bandeja', recibido.llaveTabla]);
                    }
                },
                error: () => { },
            });
    }

    recibirTodos(): void {
        this.recibiendo.set(true);
        this.service.recibirTodos()
            .pipe(finalize(() => this.recibiendo.set(false)))
            .subscribe({
                next: (res) => {
                    this.notificarRecepcion(res);
                    this.cargar();
                },
                error: () => { },
            });
    }

    private notificarRecepcion(res: IntercambioRecepcionDTO): void {
        if (!res) {
            return;
        }
        const mensaje = 'Procesados: ' + res.procesados + ', recibidos: ' + res.recibidos
            + ', rechazados: ' + res.rechazados + ', duplicados: ' + res.duplicados;
        this.notificationCenter.info('Recepción de correo', mensaje);
    }

    estadoClase(estado?: string): string {
        switch (estado) {
            case 'RECIBIDO':
                return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
            case 'CONVERTIDO':
                return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
            case 'RECHAZADO':
                return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            default:
                return 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
        }
    }

    esNoRegistrado(item: IntercambioRecibidoDTO): boolean {
        return !item.emisorRegistrado || !item.socio;
    }
}
