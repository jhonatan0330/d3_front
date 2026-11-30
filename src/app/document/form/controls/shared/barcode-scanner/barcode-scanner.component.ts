import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { BarcodeFormat } from '@zxing/library';
import { ZXingScannerModule } from '@zxing/ngx-scanner';

@Component({
    selector: 'app-barcode-scanner',
    templateUrl: './barcode-scanner.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ZXingScannerModule]
})
export class BarcodeScannerComponent {
    readonly formats = [
        BarcodeFormat.QR_CODE,
        BarcodeFormat.EAN_13,
        BarcodeFormat.CODE_128,
        BarcodeFormat.DATA_MATRIX
    ];
    readonly scanSuccess = output<string>();

    onScanSuccess(result: string): void {
        this.scanSuccess.emit(result);
    }
}
