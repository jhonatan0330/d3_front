import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface IntercambioTab {
    label: string;
    route: string;
}

@Component({
    selector: 'app-intercambio-shell',
    standalone: true,
    imports: [RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './intercambio-shell.component.html',
})
export class IntercambioShellComponent {
    tabs: IntercambioTab[] = [
        { label: 'Bandeja', route: '/intercambio/bandeja' },
        { label: 'Envíos', route: '/intercambio/envios' },
        { label: 'Perfiles de salida', route: '/intercambio/perfiles-salida' },
        { label: 'Mapeos', route: '/intercambio/mapeos' },
        { label: 'Socios', route: '/intercambio/socios' },
        { label: 'Buzones', route: '/intercambio/buzones' },
        { label: 'Configuración', route: '/intercambio/configuracion' },
    ];
}
