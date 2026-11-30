import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { NetworkConnectivityService } from 'app/shared/network-connectivity.service';

@Component({
  selector: 'app-offline-banner',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './offline-banner.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OfflineBannerComponent {
  readonly connectivity = inject(NetworkConnectivityService);

  retryPendingRequests(): void {
    this.connectivity.retryPendingRequests();
  }
}
