import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ApplicationUpdateService } from 'app/shared/application-update.service';

@Component({
  selector: 'app-update-banner',
  standalone: true,
  templateUrl: './app-update-banner.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppUpdateBannerComponent {
  readonly applicationUpdate = inject(ApplicationUpdateService);
}
