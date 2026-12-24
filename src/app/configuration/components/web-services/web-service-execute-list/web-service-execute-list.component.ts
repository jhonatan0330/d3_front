import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { WebServiceEjecucionDTO, WebServiceEjecucionFilterDTO, PedidoVentaFilterDTO } from 'app/document/document.types';
import { WebServiceConfigService } from 'app/configuration/configuracion.api';
import { DocumentApi } from 'app/document/document.api';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { FormComponent } from 'app/document/form/form.component';
import { documentFormDialogConfig } from 'app/document/form/document-form.dialog';
import { ImageFormatPipe } from 'app/shared/local-image';

@Component({
    selector: 'app-web-service-execute-list',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatIconModule,
        MatTableModule,
        MatInputModule,
        MatFormFieldModule,
        MatDatepickerModule,
        MatNativeDateModule,
        ImageFormatPipe
    ],
    templateUrl: './web-service-execute-list.component.html',
})
export class WebServiceExecuteListComponent implements OnInit, AfterViewInit, OnDestroy {
    private service = inject(WebServiceConfigService);
    private documentApi = inject(DocumentApi);
    private notificationCenter = inject(NotificationCenterService);
    private dialog = inject(MatDialog);
    @ViewChild('loadMoreExec') loadMoreExecRef!: ElementRef<HTMLDivElement>;
    private execObserver?: IntersectionObserver;

    private readonly pageSize = 25;

    execLoading = signal(false);
    execData = signal<WebServiceEjecucionDTO[]>([]);
    execCurrentPage = signal(0);
    execHasMore = signal(true);
    private debounceTimer?: ReturnType<typeof setTimeout>;
    execFilter: WebServiceEjecucionFilterDTO = { servicio: '', usuario: '', fechaEjecucionMin: undefined, fechaEjecucionMax: undefined, documento: '', modificador: '', transaccion: '', entrada: '', salida: '', masivo: '', textoRespuesta: '', sincrona: '', conError: false, paginacionRegistroInicial: 0, paginacionRegistroFinal: 25, filtroParametro: '', llaveTabla: '', estado: 'A' };
    execDisplayedColumns = ['servicio', 'usuario', 'fechaEjecucion', 'documentoNombre', 'entrada', 'salida', 'error', 'sincrona', 'acciones'];

    datesValid(): boolean {
        return !!(this.execFilter.fechaEjecucionMin && this.execFilter.fechaEjecucionMax);
    }

    ngOnInit(): void {}

    ngAfterViewInit(): void {
        this.execObserver = new IntersectionObserver((entries) => { if (entries.some(e => e.isIntersecting)) this.loadExecNext(); });
        this.execObserver.observe(this.loadMoreExecRef.nativeElement);
    }

    ngOnDestroy(): void {
        this.execObserver?.disconnect();
        clearTimeout(this.debounceTimer);
    }

    loadExecNext(): void {
        if (!this.datesValid()) return;
        if (this.execLoading() || !this.execHasMore()) return;
        this.execLoading.set(true);
        const filter: WebServiceEjecucionFilterDTO = {
            ...this.execFilter,
            fechaEjecucionMin: this.execFilter.fechaEjecucionMin
                ? new Date(this.execFilter.fechaEjecucionMin)
                : undefined,
            fechaEjecucionMax: this.execFilter.fechaEjecucionMax
                ? new Date(this.execFilter.fechaEjecucionMax)
                : undefined,
            paginacionRegistroInicial: this.execCurrentPage() * this.pageSize,
            paginacionRegistroFinal: this.pageSize
        };
        this.service.getExecutions(filter).subscribe({
            next: (res) => { this.execData.update(items => [...items, ...res]); this.execCurrentPage.update(p => p + 1); if (res.length < this.pageSize) this.execHasMore.set(false); this.execLoading.set(false); this.checkExecMore(); },
            error: () => this.execLoading.set(false)
        });
    }

    private checkExecMore(): void {
        requestAnimationFrame(() => {
            if (this.execLoading() || !this.execHasMore() || this.execData().length === 0) return;
            const rect = this.loadMoreExecRef.nativeElement.getBoundingClientRect();
            if (rect.top < window.innerHeight) this.loadExecNext();
        });
    }

    reload(): void {
        this.execCurrentPage.set(0);
        this.execHasMore.set(true);
        this.execData.set([]);
        if (this.datesValid()) {
            this.loadExecNext();
        }
    }

    onExecFilterChange(): void {
        clearTimeout(this.debounceTimer);
        this.reload();
    }

    onExecFilterInput(): void {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => this.reload(), 1000);
    }

    retryExecution(exec: WebServiceEjecucionDTO): void {
        this.notificationCenter.fire({
            title: '¿Reenviar API?',
            text: 'Se creará una nueva ejecución con los parámetros de esta ejecución fallida.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, reenviar',
            cancelButtonText: 'Cancelar'
        }).then((result) => {
            if (!result.isConfirmed) return;
            this.service.retryExecution(exec.llaveTabla).subscribe({
                next: () => {
                    this.notificationCenter.fire('Éxito', 'API reenviado correctamente', 'success');
                    this.reload();
                },
                error: (err) => {
                    const message = err?.error?.message || err?.error || 'No se pudo reenviar el API';
                    this.notificationCenter.fire('Error', message, 'error');
                }
            });
        });
    }

    openDocumento(exec: WebServiceEjecucionDTO): void {
        if (!exec.documento) return;
        const filter = new PedidoVentaFilterDTO();
        filter.llaveTabla = exec.documento;
        this.documentApi.consultarDocumento(filter).subscribe({
            next: (doc) => {
                if (!doc?.plantilla) return;
                this.dialog.open(FormComponent, documentFormDialogConfig(doc, { close2Save: true }));
            },
            error: () => {}
        });
    }
}
