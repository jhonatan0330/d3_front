import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { defer, fromEvent, Observable, Subject } from 'rxjs';
import { finalize, switchMap, take, tap } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class NetworkConnectivityService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly retryRequests = new Subject<void>();
  private readonly browserOnlineSignal = signal(
    typeof navigator === 'undefined' || navigator.onLine
  );
  private readonly networkIssueSignal = signal(false);
  private readonly pendingRetryCountSignal = signal(0);
  private readonly retryingCountSignal = signal(0);

  readonly isBrowserOnline = this.browserOnlineSignal.asReadonly();
  readonly pendingRetryCount = this.pendingRetryCountSignal.asReadonly();
  readonly isRetrying = computed(() => this.retryingCountSignal() > 0);
  readonly shouldShowBanner = computed(() =>
    !this.isBrowserOnline()
    || this.networkIssueSignal()
    || this.pendingRetryCount() > 0
    || this.isRetrying()
  );

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }

    fromEvent(window, 'online')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.browserOnlineSignal.set(true);
        this.networkIssueSignal.set(false);
      });

    fromEvent(window, 'offline')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.browserOnlineSignal.set(false));
  }

  markNetworkIssue(): void {
    this.networkIssueSignal.set(true);
  }

  markNetworkAvailable(): void {
    this.networkIssueSignal.set(false);
  }

  waitForRetry<T>(retry: () => Observable<T>): Observable<T> {
    return defer(() => {
      this.pendingRetryCountSignal.update(count => count + 1);
      let waitingForUser = true;

      return this.retryRequests.pipe(
        take(1),
        tap(() => {
          waitingForUser = false;
          this.pendingRetryCountSignal.update(count => count - 1);
          this.retryingCountSignal.update(count => count + 1);
        }),
        switchMap(() => retry().pipe(
          finalize(() => this.retryingCountSignal.update(count => count - 1))
        )),
        finalize(() => {
          if (waitingForUser) {
            this.pendingRetryCountSignal.update(count => count - 1);
          }
        })
      );
    });
  }

  retryPendingRequests(): void {
    if (!this.isBrowserOnline() || this.pendingRetryCount() === 0) {
      return;
    }

    this.retryRequests.next();
  }
}
