import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { DropdownComponent } from 'app/shared/components/dropdown/dropdown/dropdown.component';
import { DropdownItemComponent } from 'app/shared/components/dropdown/dropdown-item/dropdown-item.component';
import {
  etiquetaValidacionPropiedad,
  PropiedadValorDefinidoDTO,
  PropiedadValorDefinidoFilterDTO,
  tipoValidacionPropiedad,
} from 'app/shared/shared.domain';
import { PropertyValueService } from 'app/configuration/configuracion.api';
import { PropertyValueFormComponent } from '../property-value-form/property-value-form.component';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';

@Component({
    selector: 'app-property-value-list',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatDialogModule,
        MatIconModule,
        MatInputModule,
        MatFormFieldModule,
        MatSelectModule, DropdownComponent, DropdownItemComponent
    ],
    templateUrl: './property-value-list.component.html',
})
export class PropertyValueListComponent implements OnInit, AfterViewInit, OnDestroy {
    private notificationCenter = inject(NotificationCenterService);
    private service = inject(PropertyValueService);
    private dialog = inject(MatDialog);
    @ViewChild('loadMore') loadMoreRef!: ElementRef<HTMLDivElement>;
    private observer?: IntersectionObserver;

    loading = signal(false);
    data = signal<PropiedadValorDefinidoDTO[]>([]);
    currentPage = signal(0);
    hasMore = signal(true);
    private readonly pageSize = 25;
    private debounceTimer?: ReturnType<typeof setTimeout>;

    filter: PropiedadValorDefinidoFilterDTO = {
        estado: 'A',
        origen: '',
        origenCategoria: '',
        codigo: '',
        nombre: '',
        grupo: '',
        paginacionRegistroInicial: 0,
        paginacionRegistroFinal: 25,
        filtroParametro: '',
        llaveTabla: '',
    };

    ngOnInit(): void { this.loadNext(); }

    ngAfterViewInit(): void {
        this.observer = new IntersectionObserver((entries) => { if (entries.some(e => e.isIntersecting)) this.loadNext(); });
        this.observer.observe(this.loadMoreRef.nativeElement);
    }

    ngOnDestroy(): void {
        this.observer?.disconnect();
        clearTimeout(this.debounceTimer);
    }

    loadNext(): void {
        if (this.loading() || !this.hasMore()) return;
        this.loading.set(true);
        const f = this.filter;
        f.paginacionRegistroInicial = this.currentPage() * this.pageSize;
        f.paginacionRegistroFinal = this.pageSize;
        this.service.getPropertyValues(f).subscribe({ next: (res) => { this.data.update(items => [...items, ...res]); this.currentPage.update(p => p + 1); if (res.length < this.pageSize) this.hasMore.set(false); this.loading.set(false); this.checkMore(); }, error: () => this.loading.set(false) });
    }

    private checkMore(): void {
        requestAnimationFrame(() => {
            if (this.loading() || !this.hasMore() || this.data().length === 0) return;
            const rect = this.loadMoreRef.nativeElement.getBoundingClientRect();
            if (rect.top < window.innerHeight) this.loadNext();
        });
    }

    reload(): void {
        this.currentPage.set(0);
        this.hasMore.set(true);
        this.data.set([]);
        this.loadNext();
    }

    onFilterChange(): void {
        clearTimeout(this.debounceTimer);
        this.reload();
    }

    onFilterInput(): void {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => this.reload(), 1000);
    }

    getOrigenLabel(origen: string): string {
        const labels: Record<string, string> = { 'C': 'Campo', 'L': 'Plantilla', 'P': 'Proceso', 'D': 'Documento' };
        return labels[origen] || origen;
    }

    getOrigenBadge(origen: string): string {
        const badges: Record<string, string> = { 'C': 'badge-origen-c', 'L': 'badge-origen-l', 'P': 'badge-origen-p', 'D': 'badge-origen-d' };
        return badges[origen] || 'badge-secondary';
    }

    getEtiquetaValidacion(valoresPermitidos?: string): string {
        return etiquetaValidacionPropiedad(valoresPermitidos);
    }

    getValidacionBadge(valoresPermitidos?: string): string {
        const tipo = tipoValidacionPropiedad(valoresPermitidos);
        if (tipo === 'VALORES_PERMITIDOS') return 'text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200';
        if (tipo === 'REGEX') return 'text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200';
        if (tipo.startsWith('INTERNA_')) return 'text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200';
        return 'text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
    }

    openForm(item?: PropiedadValorDefinidoDTO): void {
        const dialogRef = this.dialog.open(PropertyValueFormComponent, {
            width: '600px', maxWidth: '90vw', disableClose: true, data: item ? { id: item.llaveTabla } : null
        });
        dialogRef.afterClosed().subscribe((result: PropiedadValorDefinidoDTO) => { if (result) this.reload(); });
    }

    toggleStatus(item: PropiedadValorDefinidoDTO): void {
        const newEstado = item.estado === 'A' ? 'I' : 'A';
        const action = newEstado === 'A' ? 'activar' : 'inactivar';
        this.notificationCenter.fire({ title: `¿${action.charAt(0).toUpperCase() + action.slice(1)} valor?`, icon: 'question', showCancelButton: true, confirmButtonText: 'Sí', cancelButtonText: 'Cancelar' })
            .then((result) => {
                if (result.isConfirmed) {
                    const updated = { ...item, estado: newEstado };
                    const request$ = newEstado === 'A'
                        ? this.service.activatePropertyValue(updated)
                        : this.service.inactivatePropertyValue(updated);
                    request$.subscribe({
                        next: () => { this.notificationCenter.fire('Éxito', `Valor ${action}do correctamente`, 'success'); this.reload(); }
                        
                    });
                }
            });
    }
}
