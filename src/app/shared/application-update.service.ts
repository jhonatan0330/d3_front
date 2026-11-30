import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter, fromEvent } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApplicationUpdateService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly swUpdate = inject(SwUpdate);
  private checkInProgress = false;

  readonly updateAvailable = signal(false);
  readonly recoveryRequired = signal(false);
  readonly reloading = signal(false);

  constructor() {
    if (!this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates
      .pipe(
        filter(event => event.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.updateAvailable.set(true));

    this.swUpdate.unrecoverable
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        console.error('El Service Worker no puede recuperar esta versión de la aplicación.', event.reason);
        this.recoveryRequired.set(true);
      });

    fromEvent(window, 'online')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.checkForUpdate());

    fromEvent(document, 'visibilitychange')
      .pipe(
        filter(() => document.visibilityState === 'visible'),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => void this.checkForUpdate());

    void this.checkForUpdate();
  }

  reload(): void {
    if (this.reloading()) {
      return;
    }
    this.reloading.set(true);
    window.location.reload();
  }

  private async checkForUpdate(): Promise<void> {
    if (!this.swUpdate.isEnabled || this.checkInProgress) {
      return;
    }

    this.checkInProgress = true;
    try {
      const updateFound = await this.swUpdate.checkForUpdate();
      if (updateFound) {
        this.updateAvailable.set(true);
      }
    } catch (error) {
      console.warn('No se pudo comprobar si hay una actualización de la aplicación.', error);
    } finally {
      this.checkInProgress = false;
    }
  }
}
