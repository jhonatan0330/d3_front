import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import { IntercambioPerfilSalidaDTO } from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-perfiles-salida',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './perfiles-salida.component.html',
})
export class PerfilesSalidaComponent implements OnInit {
    private service = inject(IntercambioService);
    private notificationCenter = inject(NotificationCenterService);

    perfiles = signal<IntercambioPerfilSalidaDTO[]>([]);
    cargando = signal(false);

    ngOnInit(): void {
        this.cargar();
    }

    cargar(): void {
        this.cargando.set(true);
        this.service.listarPerfilesSalida()
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.perfiles.set(res ?? []),
                error: () => { },
            });
    }

    cambiarEstado(item: IntercambioPerfilSalidaDTO): void {
        if (!item.llaveTabla) {
            return;
        }
        const activar = item.estado !== 'A';
        const accion = activar ? 'activar' : 'inactivar';
        this.notificationCenter.confirm('¿' + (activar ? 'Activar' : 'Inactivar') + ' perfil?',
            'El perfil "' + item.nombre + '" se ' + accion + 'á.').then((ok) => {
            if (!ok || !item.llaveTabla) {
                return;
            }
            const obs = activar ? this.service.activarPerfilSalida(item.llaveTabla) : this.service.inactivarPerfilSalida(item.llaveTabla);
            obs.subscribe({
                next: () => {
                    this.notificationCenter.success('Listo', 'El perfil se ' + (activar ? 'activó' : 'inactivó') + ' correctamente');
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
