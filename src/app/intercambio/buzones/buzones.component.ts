import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { IntercambioService } from 'app/intercambio/intercambio.service';
import {
    IntercambioBuzonDTO,
    IntercambioProveedorDTO,
    IntercambioRecepcionDTO,
} from 'app/intercambio/intercambio.types';

@Component({
    selector: 'app-buzones',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './buzones.component.html',
})
export class BuzonesComponent implements OnInit {
    private service = inject(IntercambioService);
    private notificationCenter = inject(NotificationCenterService);

    private readonly buzonVacio = (): IntercambioBuzonDTO => ({
        nombre: '',
        proveedor: 'GMAIL',
        correo: '',
        servidorImap: 'imap.gmail.com',
        puertoImap: 993,
        autenticacion: 'BASICA',
        usuario: '',
        carpeta: 'INBOX',
        activo: true,
        clave: '',
        oauthClienteId: '',
        oauthClienteSecreto: '',
        oauthRefreshToken: '',
    });

    buzones = signal<IntercambioBuzonDTO[]>([]);
    proveedores = signal<IntercambioProveedorDTO[]>([]);
    cargando = signal(false);
    guardando = signal(false);
    mostrandoFormulario = signal(false);
    esNuevo = signal(true);
    probandoKey = signal<string | null>(null);
    recibiendoKey = signal<string | null>(null);
    recibiendoTodos = signal(false);
    generandoUrl = signal(false);
    canjeando = signal(false);
    oauthUrl = signal<string | null>(null);
    buzon: IntercambioBuzonDTO = this.buzonVacio();
    codigoOauth = '';
    redirectUri = '';

    ngOnInit(): void {
        const guardado = localStorage.getItem('intercambio_oauth_redirect');
        this.redirectUri = guardado || (window.location.origin + '/intercambio/buzones');
        this.service.listarProveedores().subscribe({
            next: (res) => this.proveedores.set(res ?? []),
            error: () => { },
        });
        this.cargar();
    }

    cargar(): void {
        this.cargando.set(true);
        this.service.listarBuzones()
            .pipe(finalize(() => this.cargando.set(false)))
            .subscribe({
                next: (res) => this.buzones.set(res ?? []),
                error: () => { },
            });
    }

    proveedorActual(): IntercambioProveedorDTO | undefined {
        return this.proveedores().find((p) => p.codigo === this.buzon.proveedor);
    }

    autenticacionesDisponibles(): string[] {
        const p = this.proveedorActual();
        return p && p.autenticaciones && p.autenticaciones.length > 0 ? p.autenticaciones : ['BASICA', 'OAUTH2'];
    }

    etiquetaAutenticacion(valor: string): string {
        return valor === 'OAUTH2' ? 'OAuth2' : 'Básica (usuario y clave)';
    }

    proveedorOauth(): string | null {
        const p = this.proveedorActual();
        return p && p.oauthProveedor ? p.oauthProveedor : null;
    }

    puedeOauthAutomatico(): boolean {
        return this.buzon.autenticacion === 'OAUTH2' && !!this.proveedorOauth();
    }

    nuevo(): void {
        this.buzon = this.buzonVacio();
        const gmail = this.proveedores().find((p) => p.codigo === 'GMAIL');
        if (gmail) {
            this.buzon.servidorImap = gmail.servidorImap ?? this.buzon.servidorImap;
            this.buzon.puertoImap = gmail.puertoImap ?? this.buzon.puertoImap;
        }
        this.esNuevo.set(true);
        this.oauthUrl.set(null);
        this.codigoOauth = '';
        this.mostrandoFormulario.set(true);
    }

    editar(item: IntercambioBuzonDTO): void {
        if (!item.llaveTabla) {
            return;
        }
        this.service.obtenerBuzon(item.llaveTabla).subscribe({
            next: (res) => {
                this.buzon = {
                    ...res,
                    activo: res.activo !== false,
                    clave: '',
                    oauthClienteSecreto: '',
                    oauthRefreshToken: '',
                };
                this.esNuevo.set(false);
                this.oauthUrl.set(null);
                this.codigoOauth = '';
                this.mostrandoFormulario.set(true);
            },
            error: () => { },
        });
    }

    cancelar(): void {
        this.mostrandoFormulario.set(false);
    }

    alCambiarProveedor(codigo: string): void {
        this.buzon.proveedor = codigo;
        const p = this.proveedores().find((x) => x.codigo === codigo);
        this.oauthUrl.set(null);
        if (!p) {
            return;
        }
        if (p.servidorImap) {
            this.buzon.servidorImap = p.servidorImap;
        }
        if (p.puertoImap) {
            this.buzon.puertoImap = p.puertoImap;
        }
        const permitidas = p.autenticaciones ?? ['BASICA', 'OAUTH2'];
        if (!this.buzon.autenticacion || permitidas.indexOf(this.buzon.autenticacion) === -1) {
            this.buzon.autenticacion = permitidas[0];
        }
    }

    guardar(): void {
        if (this.guardando()) {
            return;
        }
        this.guardando.set(true);
        const request: IntercambioBuzonDTO = {
            ...this.buzon,
            nombre: (this.buzon.nombre ?? '').trim(),
            correo: (this.buzon.correo ?? '').trim().toLowerCase(),
            servidorImap: (this.buzon.servidorImap ?? '').trim() || undefined,
            usuario: (this.buzon.usuario ?? '').trim() || undefined,
            carpeta: (this.buzon.carpeta ?? '').trim() || undefined,
            clave: this.buzon.clave && this.buzon.clave.length > 0 ? this.buzon.clave : undefined,
            oauthClienteId: (this.buzon.oauthClienteId ?? '').trim() || undefined,
            oauthClienteSecreto: this.buzon.oauthClienteSecreto && this.buzon.oauthClienteSecreto.length > 0 ? this.buzon.oauthClienteSecreto : undefined,
            oauthRefreshToken: this.buzon.oauthRefreshToken && this.buzon.oauthRefreshToken.length > 0 ? this.buzon.oauthRefreshToken : undefined,
        };
        this.service.guardarBuzon(request)
            .pipe(finalize(() => this.guardando.set(false)))
            .subscribe({
                next: () => {
                    this.notificationCenter.success('Buzón guardado', 'El buzón se guardó correctamente');
                    this.mostrandoFormulario.set(false);
                    this.cargar();
                },
                error: () => { },
            });
    }

    probar(item: IntercambioBuzonDTO): void {
        if (!item.llaveTabla || this.probandoKey()) {
            return;
        }
        this.probandoKey.set(item.llaveTabla);
        this.service.probarBuzon(item.llaveTabla)
            .pipe(finalize(() => this.probandoKey.set(null)))
            .subscribe({
                next: (res) => {
                    if (res && res.exito) {
                        this.notificationCenter.success('Conexión exitosa', res.mensaje || 'El buzón respondió correctamente');
                    } else {
                        this.notificationCenter.error('Error de conexión', (res && res.mensaje) || 'No fue posible conectar con el buzón');
                    }
                },
                error: () => { },
            });
    }

    recibir(item: IntercambioBuzonDTO): void {
        if (!item.llaveTabla || this.recibiendoKey()) {
            return;
        }
        this.recibiendoKey.set(item.llaveTabla);
        this.service.recibirBuzon(item.llaveTabla)
            .pipe(finalize(() => this.recibiendoKey.set(null)))
            .subscribe({
                next: (res) => {
                    this.notificarRecepcion(res);
                    this.cargar();
                },
                error: () => this.cargar(),
            });
    }

    recibirTodos(): void {
        if (this.recibiendoTodos()) {
            return;
        }
        this.recibiendoTodos.set(true);
        this.service.recibirTodos()
            .pipe(finalize(() => this.recibiendoTodos.set(false)))
            .subscribe({
                next: (res) => {
                    this.notificarRecepcion(res);
                    this.cargar();
                },
                error: () => this.cargar(),
            });
    }

    private notificarRecepcion(res: IntercambioRecepcionDTO): void {
        if (!res) {
            return;
        }
        const mensaje = 'Procesados: ' + res.procesados + ', recibidos: ' + res.recibidos
            + ', rechazados: ' + res.rechazados + ', duplicados: ' + res.duplicados;
        this.notificationCenter.info('Recepción de correo', mensaje);
    }

    cambiarEstado(item: IntercambioBuzonDTO): void {
        if (!item.llaveTabla) {
            return;
        }
        const activar = item.estado !== 'A';
        this.notificationCenter.confirm('¿' + (activar ? 'Activar' : 'Inactivar') + ' buzón?',
            'El buzón "' + item.nombre + '" se ' + (activar ? 'activará' : 'inactivará') + '.').then((ok) => {
            if (!ok || !item.llaveTabla) {
                return;
            }
            const obs = activar ? this.service.activarBuzon(item.llaveTabla) : this.service.inactivarBuzon(item.llaveTabla);
            obs.subscribe({
                next: () => {
                    this.notificationCenter.success('Listo', 'El buzón se ' + (activar ? 'activó' : 'inactivó') + ' correctamente');
                    this.cargar();
                },
                error: () => { },
            });
        });
    }

    generarUrl(): void {
        const proveedor = this.proveedorOauth();
        if (!proveedor) {
            return;
        }
        const clienteId = (this.buzon.oauthClienteId ?? '').trim();
        if (!clienteId) {
            this.notificationCenter.warn('Datos incompletos', 'Indique el cliente OAuth2 (client id)');
            return;
        }
        if (!this.redirectUri || !this.redirectUri.trim()) {
            this.notificationCenter.warn('Datos incompletos', 'Indique la URI de redirección');
            return;
        }
        this.generandoUrl.set(true);
        localStorage.setItem('intercambio_oauth_redirect', this.redirectUri.trim());
        this.service.generarUrlOauth({ proveedor, clienteId, redirectUri: this.redirectUri.trim() })
            .pipe(finalize(() => this.generandoUrl.set(false)))
            .subscribe({
                next: (res) => this.oauthUrl.set(res && res.url ? res.url : null),
                error: () => { },
            });
    }

    canjearCodigo(): void {
        const proveedor = this.proveedorOauth();
        if (!proveedor) {
            return;
        }
        const clienteId = (this.buzon.oauthClienteId ?? '').trim();
        const clienteSecreto = (this.buzon.oauthClienteSecreto ?? '').trim();
        const code = (this.codigoOauth ?? '').trim();
        if (!clienteId || !clienteSecreto) {
            this.notificationCenter.warn('Datos incompletos', 'Indique el cliente OAuth2 y su secreto');
            return;
        }
        if (!code) {
            this.notificationCenter.warn('Datos incompletos', 'Pegue el código de autorización devuelto por el proveedor');
            return;
        }
        this.canjeando.set(true);
        this.service.intercambiarOauth({ proveedor, clienteId, clienteSecreto, code, redirectUri: this.redirectUri.trim() })
            .pipe(finalize(() => this.canjeando.set(false)))
            .subscribe({
                next: (res) => {
                    if (res && res.refreshToken) {
                        this.buzon.oauthRefreshToken = res.refreshToken;
                        this.codigoOauth = '';
                        this.notificationCenter.success('Token obtenido', 'El refresh token se cargó en el formulario. Guarde el buzón para conservarlo.');
                    } else {
                        this.notificationCenter.warn('Sin refresh token', 'El proveedor no devolvió un refresh token. Verifique que la aplicación solicite acceso offline y vuelva a intentar.');
                    }
                },
                error: () => { },
            });
    }

    copiarUrl(): void {
        const url = this.oauthUrl();
        if (!url) {
            return;
        }
        navigator.clipboard.writeText(url)
            .then(() => this.notificationCenter.info('Copiado', 'URL copiada al portapapeles'))
            .catch(() => { });
    }

    estadoClase(estado?: string): string {
        return estado === 'A'
            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
    }
}
