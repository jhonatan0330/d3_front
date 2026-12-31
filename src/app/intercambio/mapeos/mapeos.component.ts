import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import { IntercambioMapeoDTO } from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-mapeos',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './mapeos.component.html',
})
export class MapeosComponent implements OnInit {
    private service = inject(IntercambioService);
    private notificationCenter = inject(NotificationCenterService);

    mapeos = signal<IntercambioMapeoDTO[]>([]);
    cargando = signal(false);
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
        this.service.listarMapeos(filtro)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.mapeos.set(res ?? []),
                error: () => { },
            });
    }

    limpiarFiltros(): void {
        this.filtro = { texto: '', estado: '' };
        this.cargar();
    }

    cambiarEstado(item: IntercambioMapeoDTO): void {
        if (!item.llaveTabla) {
            return;
        }
        const activar = item.estado !== 'A';
        this.notificationCenter.confirm('¿' + (activar ? 'Activar' : 'Inactivar') + ' mapeo?',
            'El mapeo "' + item.nombre + '" se ' + (activar ? 'activará' : 'inactivará') + '.').then((ok) => {
            if (!ok || !item.llaveTabla) {
                return;
            }
            const obs = activar ? this.service.activarMapeo(item.llaveTabla) : this.service.inactivarMapeo(item.llaveTabla);
            obs.subscribe({
                next: () => {
                    this.notificationCenter.success('Listo', 'El mapeo se ' + (activar ? 'activó' : 'inactivó') + ' correctamente');
                    this.cargar();
                },
                error: () => { },
            });
        });
    }

    estadoClase(estado?: string): string {
        return estado === 'A'
            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
    }
}
