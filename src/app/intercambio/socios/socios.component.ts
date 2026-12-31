import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import { IntercambioSocioDTO } from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-socios',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './socios.component.html',
})
export class SociosComponent implements OnInit {
    private service = inject(IntercambioService);
    private notificationCenter = inject(NotificationCenterService);

    private readonly socioVacio = (): IntercambioSocioDTO => ({
        codigo: '',
        nombre: '',
        identificador: '',
        correo: '',
        esEmisor: true,
        esReceptor: true,
    });

    socios = signal<IntercambioSocioDTO[]>([]);
    cargando = signal(false);
    guardando = signal(false);
    mostrandoFormulario = signal(false);
    esNuevo = signal(true);
    filtro = { texto: '', estado: '' };
    socio: IntercambioSocioDTO = this.socioVacio();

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
        this.service.listarSocios(filtro)
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.socios.set(res ?? []),
                error: () => { },
            });
    }

    limpiarFiltros(): void {
        this.filtro = { texto: '', estado: '' };
        this.cargar();
    }

    nuevo(): void {
        this.socio = this.socioVacio();
        this.esNuevo.set(true);
        this.mostrandoFormulario.set(true);
    }

    editar(item: IntercambioSocioDTO): void {
        this.socio = {
            ...item,
            esEmisor: item.esEmisor !== false,
            esReceptor: item.esReceptor !== false,
        };
        this.esNuevo.set(false);
        this.mostrandoFormulario.set(true);
    }

    cancelar(): void {
        this.mostrandoFormulario.set(false);
    }

    guardar(): void {
        if (this.guardando()) {
            return;
        }
        this.guardando.set(true);
        const request: IntercambioSocioDTO = {
            ...this.socio,
            codigo: (this.socio.codigo ?? '').trim() || undefined,
            nombre: (this.socio.nombre ?? '').trim(),
            identificador: (this.socio.identificador ?? '').trim() || undefined,
            correo: (this.socio.correo ?? '').trim().toLowerCase(),
            esEmisor: !!this.socio.esEmisor,
            esReceptor: !!this.socio.esReceptor,
        };
        this.service.guardarSocio(request)
            .pipe(finalize(() => this.guardando.set(false)))
            .subscribe({
                next: () => {
                    this.notificationCenter.success('Socio guardado', 'El socio se guardó correctamente');
                    this.mostrandoFormulario.set(false);
                    this.cargar();
                },
                error: () => { },
            });
    }

    cambiarEstado(item: IntercambioSocioDTO): void {
        if (!item.llaveTabla) {
            return;
        }
        const activar = item.estado !== 'A';
        this.notificationCenter.confirm('¿' + (activar ? 'Activar' : 'Inactivar') + ' socio?',
            'El socio "' + item.nombre + '" se ' + (activar ? 'activará' : 'inactivará') + '.').then((ok) => {
            if (!ok || !item.llaveTabla) {
                return;
            }
            const obs = activar ? this.service.activarSocio(item.llaveTabla) : this.service.inactivarSocio(item.llaveTabla);
            obs.subscribe({
                next: () => {
                    this.notificationCenter.success('Listo', 'El socio se ' + (activar ? 'activó' : 'inactivó') + ' correctamente');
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
