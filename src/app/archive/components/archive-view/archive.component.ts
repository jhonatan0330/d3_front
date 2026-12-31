import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TemplateSelectorComponent } from 'app/configuration/components/shared/template-selector/template-selector.component';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { ArchiveApi } from 'app/archive/archive.api';
import {
    ArchiveLoteDTO,
    ArchiveLoteFilterDTO,
    ArchiveMigrationResponse,
    ArchivePreflightDTO,
} from 'app/archive/archive.types';
import { exhaustMap, forkJoin, interval, startWith, Subscription, takeWhile } from 'rxjs';

const PAGE_SIZE = 50;
const ACTIVE_STATES = new Set(['PENDIENTE', 'PROCESANDO', 'COMPLETADO', 'VERIFICANDO', 'PURGANDO']);

@Component({
    selector: 'app-archive',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, TemplateSelectorComponent],
    templateUrl: './archive.component.html',
})
export class ArchiveComponent implements OnInit {
    private readonly formBuilder = inject(FormBuilder);
    private readonly api = inject(ArchiveApi);
    private readonly notifications = inject(NotificationCenterService);
    private readonly destroyRef = inject(DestroyRef);
    private pollingSubscription?: Subscription;

    readonly migrationForm = this.formBuilder.nonNullable.group({
        plantilla: ['', Validators.required],
        destinoUrl: ['jdbc:postgresql://', Validators.required],
        destinoUsuario: ['', Validators.required],
        destinoClave: [''],
        fechaInicio: ['', Validators.required],
        fechaFin: ['', Validators.required],
        tamanoLote: [500, [Validators.required, Validators.min(1), Validators.max(10000)]],
        procesarAhora: [false],
        purgaAuto: [false],
    });

    readonly filterForm = this.formBuilder.nonNullable.group({
        key: [''],
        plantilla: [''],
        state: [''],
        fechaCreacionDesde: [''],
        fechaCreacionHasta: [''],
    });

    readonly pendingForm = this.formBuilder.nonNullable.group({
        cantidadLotes: [1, [Validators.required, Validators.min(1), Validators.max(50)]],
        purgaAuto: ['false'],
    });

    readonly lots = signal<ArchiveLoteDTO[]>([]);
    readonly selectedLot = signal<ArchiveLoteDTO | null>(null);
    readonly preflight = signal<ArchivePreflightDTO | null>(null);
    readonly migrationResponse = signal<ArchiveMigrationResponse | null>(null);
    readonly isLoadingLots = signal(false);
    readonly isLoadingDetail = signal(false);
    readonly isCheckingDestination = signal(false);
    readonly isSubmitting = signal(false);
    readonly isPolling = signal(false);
    readonly pageOffset = signal(0);
    readonly pageSize = PAGE_SIZE;
    readonly errorMessage = signal('');

    ngOnInit(): void {
        this.loadLots();
    }

    destination(): string {
        const value = this.migrationForm.getRawValue();
        return `${value.destinoUrl.trim()};;${value.destinoUsuario.trim()};;${value.destinoClave}`;
    }

    checkDestination(): void {
        this.isCheckingDestination.set(true);
        this.errorMessage.set('');
        const { destinoUrl, destinoUsuario, destinoClave } = this.migrationForm.getRawValue();
        const hasDestination = !!(destinoUrl.trim() || destinoUsuario.trim() || destinoClave);
        this.api.preflight(hasDestination ? { destino: this.destination() } : {})
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (result) => {
                    this.preflight.set(result);
                    this.isCheckingDestination.set(false);
                },
                error: (error: unknown) => {
                    this.errorMessage.set(this.errorText(error));
                    this.isCheckingDestination.set(false);
                },
            });
    }

    createMigration(): void {
        if (this.migrationForm.invalid) {
            this.migrationForm.markAllAsTouched();
            return;
        }

        const form = this.migrationForm.getRawValue();
        const confirmCreate = form.purgaAuto
            ? this.notifications.confirm(
                '¿Activar purga automática?',
                'El procesamiento posterior podrá eliminar permanentemente los documentos de la base de datos de origen después de verificarlos.'
            )
            : Promise.resolve(true);

        void confirmCreate.then((confirmed) => {
            if (!confirmed) {
                return;
            }

            this.isSubmitting.set(true);
            this.errorMessage.set('');
            this.api.crearMigracion({
                plantilla: form.plantilla,
                destino: this.destination(),
                fechaInicio: form.fechaInicio,
                fechaFin: form.fechaFin,
                tamanoLote: form.tamanoLote,
                procesarAhora: form.procesarAhora,
                purgaAuto: form.purgaAuto,
            })
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe({
                    next: (response) => {
                        this.migrationResponse.set(response);
                        this.isSubmitting.set(false);
                        this.migrationForm.controls.destinoClave.setValue('');
                        this.notifications.success('Migración creada', response.mensaje);
                        this.loadLots();
                        this.selectFirstReturnedLot(response);
                        if (response.procesandoEnSegundoPlano && response.loteKeys?.length) {
                            this.watchLots(response.loteKeys);
                        }
                    },
                    error: (error: unknown) => {
                        this.errorMessage.set(this.errorText(error));
                        this.isSubmitting.set(false);
                    },
                });
        });
    }

    loadLots(offset = this.pageOffset()): void {
        const filter = this.toFilter(offset);
        this.isLoadingLots.set(true);
        this.errorMessage.set('');
        this.api.listarLotes(filter)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (result) => {
                    this.lots.set(result ?? []);
                    this.pageOffset.set(offset);
                    this.isLoadingLots.set(false);
                    const selected = this.selectedLot();
                    if (selected) {
                        const refreshed = this.lots().find((lot) => lot.key === selected.key);
                        if (refreshed) {
                            this.selectedLot.set(refreshed);
                        }
                    }
                },
                error: (error: unknown) => {
                    this.errorMessage.set(this.errorText(error));
                    this.isLoadingLots.set(false);
                },
            });
    }

    applyFilters(): void {
        this.loadLots(0);
    }

    clearFilters(): void {
        this.filterForm.reset();
        this.loadLots(0);
    }

    selectLot(lot: ArchiveLoteDTO): void {
        this.isLoadingDetail.set(true);
        this.errorMessage.set('');
        this.api.obtenerLote(lot.key)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (detail) => {
                    this.selectedLot.set(detail);
                    this.isLoadingDetail.set(false);
                },
                error: (error: unknown) => {
                    this.errorMessage.set(this.errorText(error));
                    this.isLoadingDetail.set(false);
                },
            });
    }

    processLot(): void {
        const lot = this.selectedLot();
        if (!lot) {
            return;
        }
        const confirmation = lot.purgaAuto
            ? this.notifications.confirm(
                'Procesar con purga automática',
                'Este lote tiene purga automática activada. Al superar la verificación, los documentos podrán eliminarse de la base de origen.'
            )
            : Promise.resolve(true);
        void confirmation.then((confirmed) => {
            if (confirmed) {
                this.runLotAction(() => this.api.procesarLote(lot.key));
            }
        });
    }

    verifyLot(): void {
        const lot = this.selectedLot();
        if (lot) {
            this.runLotAction(() => this.api.verificarLote(lot.key));
        }
    }

    purgeLot(): void {
        const lot = this.selectedLot();
        if (!lot) {
            return;
        }
        void this.notifications.confirm(
            '¿Purgar este lote?',
            'Esta acción elimina permanentemente los documentos de la base de datos de origen. El destino se volverá a verificar antes de cada eliminación.'
        ).then((confirmed) => {
            if (confirmed) {
                this.runLotAction(() => this.api.purgarLote(lot.key, { confirmar: true }));
            }
        });
    }

    processPendingLots(): void {
        if (this.pendingForm.invalid) {
            this.pendingForm.markAllAsTouched();
            return;
        }
        const form = this.pendingForm.getRawValue();
        const request: { cantidadLotes: number; procesarEnSegundoPlano: boolean; purgaAuto?: boolean } = {
            cantidadLotes: form.cantidadLotes,
            procesarEnSegundoPlano: true,
        };
        if (form.purgaAuto !== 'false') {
            request.purgaAuto = form.purgaAuto === 'true';
        }

        const confirmation = form.purgaAuto === 'disabled'
            ? Promise.resolve(true)
            : this.notifications.confirm(
                '¿Encolar lotes que podrían purgar el origen?',
                'Con la configuración seleccionada, uno o más lotes podrían eliminar permanentemente sus documentos de origen después de verificarlos.'
            );
        void confirmation.then((confirmed) => {
            if (!confirmed) {
                return;
            }
            this.isSubmitting.set(true);
            this.errorMessage.set('');
            this.api.procesarPendientes(request)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe({
                    next: (response) => {
                        this.migrationResponse.set(response);
                        this.isSubmitting.set(false);
                        this.notifications.success('Procesamiento en segundo plano', response.mensaje);
                        if (response.loteKeys?.length) {
                            this.watchLots(response.loteKeys);
                        }
                    },
                    error: (error: unknown) => {
                        this.errorMessage.set(this.errorText(error));
                        this.isSubmitting.set(false);
                    },
                });
        });
    }

    canProcess(lot: ArchiveLoteDTO): boolean {
        return ['PENDIENTE', 'PROCESANDO', 'COMPLETADO', 'VERIFICANDO', 'FALLIDO', 'VERIFICACION_FALLIDA'].includes(lot.state ?? '');
    }

    canVerify(lot: ArchiveLoteDTO): boolean {
        return ['COMPLETADO', 'VERIFICACION_FALLIDA'].includes(lot.state ?? '');
    }

    canPurge(lot: ArchiveLoteDTO): boolean {
        return ['VERIFICADO', 'PURGA_FALLIDA'].includes(lot.state ?? '');
    }

    hasNextPage(): boolean {
        return this.lots().length === this.pageSize;
    }

    previousPage(): void {
        this.loadLots(Math.max(0, this.pageOffset() - this.pageSize));
    }

    nextPage(): void {
        if (this.hasNextPage()) {
            this.loadLots(this.pageOffset() + this.pageSize);
        }
    }

    private runLotAction(action: () => ReturnType<ArchiveApi['procesarLote']>): void {
        this.isSubmitting.set(true);
        this.errorMessage.set('');
        action()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (lot) => {
                    this.selectedLot.set(lot);
                    this.isSubmitting.set(false);
                    this.loadLots();
                },
                error: (error: unknown) => {
                    this.errorMessage.set(this.errorText(error));
                    this.isSubmitting.set(false);
                    const selected = this.selectedLot();
                    if (selected) {
                        this.selectLot(selected);
                    }
                    this.loadLots();
                },
            });
    }

    private toFilter(offset: number): ArchiveLoteFilterDTO {
        const form = this.filterForm.getRawValue();
        const filter: ArchiveLoteFilterDTO = { offset, limit: this.pageSize };
        if (form.key.trim()) {
            filter.key = form.key.trim();
        }
        if (form.plantilla.trim()) {
            filter.plantilla = form.plantilla.trim();
        }
        if (form.state.trim()) {
            filter.state = form.state.trim();
        }
        if (form.fechaCreacionDesde) {
            filter.fechaCreacionDesde = form.fechaCreacionDesde;
        }
        if (form.fechaCreacionHasta) {
            filter.fechaCreacionHasta = form.fechaCreacionHasta;
        }
        return filter;
    }

    private selectFirstReturnedLot(response: ArchiveMigrationResponse): void {
        const key = response.loteKeys?.[0];
        if (key) {
            this.api.obtenerLote(key)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe({
                    next: (lot) => this.selectedLot.set(lot),
                    error: (error: unknown) => this.errorMessage.set(this.errorText(error)),
                });
        }
    }

    private watchLots(keys: string[]): void {
        if (!keys.length) {
            return;
        }
        this.pollingSubscription?.unsubscribe();
        this.isPolling.set(true);
        this.pollingSubscription = interval(4000).pipe(
            startWith(0),
            exhaustMap(() => forkJoin(keys.map((key) => this.api.obtenerLote(key)))),
            takeWhile((updated) => updated.some((lot) => ACTIVE_STATES.has(lot.state ?? '')), true),
            takeUntilDestroyed(this.destroyRef),
        ).subscribe({
            next: (updated) => {
                const updatedByKey = new Map(updated.map((lot) => [lot.key, lot]));
                this.lots.update((lots) => lots.map((lot) => updatedByKey.get(lot.key) ?? lot));
                const selected = this.selectedLot();
                if (selected) {
                    this.selectedLot.set(updatedByKey.get(selected.key) ?? selected);
                } else if (updated[0]) {
                    this.selectedLot.set(updated[0]);
                }
                if (!updated.some((lot) => ACTIVE_STATES.has(lot.state ?? ''))) {
                    this.isPolling.set(false);
                    this.loadLots();
                }
            },
            error: (error: unknown) => {
                this.isPolling.set(false);
                this.errorMessage.set(this.errorText(error));
            },
            complete: () => this.isPolling.set(false),
        });
    }

    private errorText(error: unknown): string {
        return typeof error === 'string' && error.trim()
            ? error
            : 'No fue posible completar la operación. Revisa la conexión e inténtalo de nuevo.';
    }
}
