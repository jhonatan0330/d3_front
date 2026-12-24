import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { DropdownComponent } from 'app/shared/components/dropdown/dropdown/dropdown.component';
import { DropdownItemComponent } from 'app/shared/components/dropdown/dropdown-item/dropdown-item.component';
import { IndicatorDTO } from 'app/accounting/domain/IndicatorDTO';
import { IndicatorFilterDTO } from 'app/accounting/domain/IndicatorFilterDTO';
import { IndicatorConfigService } from 'app/configuration/configuracion.api';
import { IndicatorFormComponent } from '../indicator-form/indicator-form.component';
import { ProcessSelectorComponent } from '../../shared/process-selector/process-selector.component';
import { ImageFormatPipe } from 'app/shared/local-image';

@Component({
    selector: 'app-indicator-list',
    standalone: true,
    imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule, MatInputModule, MatFormFieldModule, MatSelectModule, DropdownComponent, DropdownItemComponent, ProcessSelectorComponent, ImageFormatPipe],
    templateUrl: './indicator-list.component.html',
})
export class IndicatorListComponent implements OnInit, AfterViewInit, OnDestroy {
    private notificationCenter = inject(NotificationCenterService);
    private service = inject(IndicatorConfigService);
    private dialog = inject(MatDialog);
    @ViewChild('loadMore') loadMoreRef!: ElementRef<HTMLDivElement>;
    private observer?: IntersectionObserver;

    loading = signal(false);
    data = signal<IndicatorDTO[]>([]);
    currentPage = signal(0);
    hasMore = signal(true);
    private readonly pageSize = 25;
    private debounceTimer?: ReturnType<typeof setTimeout>;

    filter: IndicatorFilterDTO = {
        key: '',
        startRow: 0,
        endRow: 25,
        filter: '',
        state: 'A',
        nombre: '',
        codigo: '',
        proceso: '',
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
        f.startRow = this.currentPage() * this.pageSize;
        f.endRow = f.startRow + this.pageSize;
        this.service.getIndicadores(f).subscribe({ next: (res) => { this.data.update(items => [...items, ...res]); this.currentPage.update(p => p + 1); if (res.length < this.pageSize) this.hasMore.set(false); this.loading.set(false); this.checkMore(); }, error: () => this.loading.set(false) });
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

    onImageError(event: Event): void {
        (event.target as HTMLImageElement).src = 'assets/icons/icon-192x192.png';
    }

    openForm(item?: IndicatorDTO): void {
        const dialogRef = this.dialog.open(IndicatorFormComponent, { disableClose: true, width: '700px', maxWidth: '90vw', data: item ? { id: item.llaveTabla } : null });
        dialogRef.afterClosed().subscribe((result: IndicatorDTO) => { if (result) this.reload(); });
    }

    toggleStatus(item: IndicatorDTO): void {
        const newEstado = item.estado === 'A' ? 'I' : 'A';
        const action = newEstado === 'A' ? 'activar' : 'inactivar';
        this.notificationCenter.fire({ title: `¿${action.charAt(0).toUpperCase() + action.slice(1)} indicador?`, icon: 'question', showCancelButton: true, confirmButtonText: 'Sí', cancelButtonText: 'Cancelar' })
            .then((result) => { if (result.isConfirmed) { const updated = { ...item, estado: newEstado }; const request$ = newEstado === 'A' ? this.service.activateIndicador(updated) : this.service.inactivateIndicador(updated); request$.subscribe({ next: () => { this.notificationCenter.fire('Éxito', `Indicador ${action}do correctamente`, 'success'); this.reload(); } }); }});
    }
}
