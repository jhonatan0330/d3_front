import { Injectable } from '@angular/core';
import Swal from 'sweetalert2/dist/sweetalert2.esm.all.js';

@Injectable({ providedIn: 'root' })
export class NotificationCenterService {

  private lastAlert: Promise<unknown> = Promise.resolve();

  info(title: string, text?: string): Promise<unknown> {
    this.lastAlert = Swal.fire({ title, text, icon: 'info', confirmButtonText: 'Aceptar' });
    return this.lastAlert;
  }

  success(title: string, text?: string): Promise<unknown> {
    this.lastAlert = Swal.fire({ title, text, icon: 'success', confirmButtonText: 'Aceptar' });
    return this.lastAlert;
  }

  warn(title: string, text?: string): Promise<unknown> {
    this.lastAlert = Swal.fire({ title, text, icon: 'warning', confirmButtonText: 'Aceptar' });
    return this.lastAlert;
  }

  error(title: string, text?: string): Promise<unknown> {
    this.lastAlert = Swal.fire({ title, text, icon: 'error', confirmButtonText: 'Aceptar' });
    return this.lastAlert;
  }

  whenClosed(): Promise<void> {
    return this.lastAlert.then(() => undefined);
  }

  // Confirm dialog that resolves to true/false
  confirm(title: string, text?: string): Promise<boolean> {
    return Swal.fire({
      title,
      text,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí',
      cancelButtonText: 'No'
    }).then(result => !!result.isConfirmed);
  }

  // Specialized notification for date events; can be changed to return a Promise if needed
  notifyDate(received: Date) {
    const text = `Se recibió la fecha ${received.toLocaleString()}.`;
    this.info('Fecha recibida', text);
  }

  // Forward SweetAlert2 arguments directly and return the promise
  fire(...args: any[]): Promise<any> {
    return (Swal.fire as (...args: any[]) => Promise<any>)(...args);
  }

  showLoading(): void {
    Swal.showLoading();
  }

  getPopup(): HTMLElement | null {
    return Swal.getPopup();
  }

  getTimerLeft(): number {
    return Swal.getTimerLeft() ?? 0;
  }

  close(): void {
    Swal.close();
  }

  isVisible(): boolean {
    return Swal.isVisible();
  }

  // Simple toast helper (uses Swal's toast mode)
  toast(title: string, text?: string, opts: any = {}) {
    const options = Object.assign({
      toast: true,
      position: opts.position || 'top-end',
      showConfirmButton: false,
      timer: opts.timer || 3000,
      icon: opts.icon || 'info',
      title,
      text
    }, opts);
    Swal.fire(options);
  }

}
