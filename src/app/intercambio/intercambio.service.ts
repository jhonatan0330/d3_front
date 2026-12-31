import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LocalStoreService } from 'app/shared/local-store.service';
import {
    IntercambioAcuseRequest,
    IntercambioBuzonDTO,
    IntercambioCampoDTO,
    IntercambioConversionDTO,
    IntercambioConversionRequest,
    IntercambioEnvioDTO,
    IntercambioEnvioRequest,
    IntercambioFilterDTO,
    IntercambioIdentidadDTO,
    IntercambioMapeoDTO,
    IntercambioOauthIntercambioRequest,
    IntercambioOauthTokenDTO,
    IntercambioOauthUrlRequest,
    IntercambioOperacionDTO,
    IntercambioPerfilSalidaDTO,
    IntercambioPlantillaDTO,
    IntercambioProveedorDTO,
    IntercambioRecepcionDTO,
    IntercambioRecibidoDTO,
    IntercambioSocioDTO,
    IntercambioSubidaRequest,
} from './intercambio.types';

@Injectable({ providedIn: 'root' })
export class IntercambioService {
    private http = inject(HttpClient);
    private ls = inject(LocalStoreService);

    private url(path: string): string {
        return this.ls.getUrlAccess('/intercambio' + path);
    }

    obtenerIdentidad(): Observable<IntercambioIdentidadDTO | null> {
        return this.http.get<IntercambioIdentidadDTO | null>(this.url('/identidad'));
    }

    guardarIdentidad(dto: IntercambioIdentidadDTO): Observable<IntercambioIdentidadDTO> {
        return this.http.post<IntercambioIdentidadDTO>(this.url('/identidad'), dto);
    }

    listarSocios(filtro?: IntercambioFilterDTO): Observable<IntercambioSocioDTO[]> {
        return this.http.post<IntercambioSocioDTO[]>(this.url('/socios/list'), filtro ?? {});
    }

    obtenerSocio(key: string): Observable<IntercambioSocioDTO> {
        return this.http.get<IntercambioSocioDTO>(this.url('/socios/' + key));
    }

    guardarSocio(dto: IntercambioSocioDTO): Observable<IntercambioSocioDTO> {
        return this.http.post<IntercambioSocioDTO>(this.url('/socios'), dto);
    }

    activarSocio(key: string): Observable<IntercambioSocioDTO> {
        return this.http.post<IntercambioSocioDTO>(this.url('/socios/' + key + '/activar'), {});
    }

    inactivarSocio(key: string): Observable<IntercambioSocioDTO> {
        return this.http.post<IntercambioSocioDTO>(this.url('/socios/' + key + '/inactivar'), {});
    }

    listarProveedores(): Observable<IntercambioProveedorDTO[]> {
        return this.http.get<IntercambioProveedorDTO[]>(this.url('/proveedores'));
    }

    listarPlantillas(): Observable<IntercambioPlantillaDTO[]> {
        return this.http.get<IntercambioPlantillaDTO[]>(this.url('/plantillas'));
    }

    listarCamposPlantilla(key: string): Observable<IntercambioCampoDTO[]> {
        return this.http.get<IntercambioCampoDTO[]>(this.url('/plantillas/' + key + '/campos'));
    }

    listarBuzones(): Observable<IntercambioBuzonDTO[]> {
        return this.http.get<IntercambioBuzonDTO[]>(this.url('/buzones'));
    }

    obtenerBuzon(key: string): Observable<IntercambioBuzonDTO> {
        return this.http.get<IntercambioBuzonDTO>(this.url('/buzones/' + key));
    }

    guardarBuzon(dto: IntercambioBuzonDTO): Observable<IntercambioBuzonDTO> {
        return this.http.post<IntercambioBuzonDTO>(this.url('/buzones'), dto);
    }

    activarBuzon(key: string): Observable<IntercambioBuzonDTO> {
        return this.http.post<IntercambioBuzonDTO>(this.url('/buzones/' + key + '/activar'), {});
    }

    inactivarBuzon(key: string): Observable<IntercambioBuzonDTO> {
        return this.http.post<IntercambioBuzonDTO>(this.url('/buzones/' + key + '/inactivar'), {});
    }

    probarBuzon(key: string): Observable<IntercambioOperacionDTO> {
        return this.http.post<IntercambioOperacionDTO>(this.url('/buzones/' + key + '/probar'), {});
    }

    recibirBuzon(key: string): Observable<IntercambioRecepcionDTO> {
        return this.http.post<IntercambioRecepcionDTO>(this.url('/buzones/' + key + '/recibir'), {});
    }

    recibirTodos(): Observable<IntercambioRecepcionDTO> {
        return this.http.post<IntercambioRecepcionDTO>(this.url('/buzones/recibir-todos'), {});
    }

    listarPerfilesSalida(): Observable<IntercambioPerfilSalidaDTO[]> {
        return this.http.get<IntercambioPerfilSalidaDTO[]>(this.url('/perfiles-salida'));
    }

    obtenerPerfilSalida(key: string): Observable<IntercambioPerfilSalidaDTO> {
        return this.http.get<IntercambioPerfilSalidaDTO>(this.url('/perfiles-salida/' + key));
    }

    guardarPerfilSalida(dto: IntercambioPerfilSalidaDTO): Observable<IntercambioPerfilSalidaDTO> {
        return this.http.post<IntercambioPerfilSalidaDTO>(this.url('/perfiles-salida'), dto);
    }

    activarPerfilSalida(key: string): Observable<IntercambioPerfilSalidaDTO> {
        return this.http.post<IntercambioPerfilSalidaDTO>(this.url('/perfiles-salida/' + key + '/activar'), {});
    }

    inactivarPerfilSalida(key: string): Observable<IntercambioPerfilSalidaDTO> {
        return this.http.post<IntercambioPerfilSalidaDTO>(this.url('/perfiles-salida/' + key + '/inactivar'), {});
    }

    listarEnvios(filtro?: IntercambioFilterDTO): Observable<IntercambioEnvioDTO[]> {
        return this.http.post<IntercambioEnvioDTO[]>(this.url('/envios/list'), filtro ?? {});
    }

    obtenerEnvio(key: string): Observable<IntercambioEnvioDTO> {
        return this.http.get<IntercambioEnvioDTO>(this.url('/envios/' + key));
    }

    enviar(dto: IntercambioEnvioRequest): Observable<IntercambioEnvioDTO> {
        return this.http.post<IntercambioEnvioDTO>(this.url('/envios'), dto);
    }

    reenviar(key: string): Observable<IntercambioEnvioDTO> {
        return this.http.post<IntercambioEnvioDTO>(this.url('/envios/' + key + '/reenviar'), {});
    }

    listarRecibidos(filtro?: IntercambioFilterDTO): Observable<IntercambioRecibidoDTO[]> {
        return this.http.post<IntercambioRecibidoDTO[]>(this.url('/recibidos/list'), filtro ?? {});
    }

    obtenerRecibido(key: string): Observable<IntercambioRecibidoDTO> {
        return this.http.get<IntercambioRecibidoDTO>(this.url('/recibidos/' + key));
    }

    subirRecibido(dto: IntercambioSubidaRequest): Observable<IntercambioRecibidoDTO> {
        return this.http.post<IntercambioRecibidoDTO>(this.url('/recibidos/subir'), dto);
    }

    convertirRecibido(key: string, dto?: IntercambioConversionRequest): Observable<IntercambioConversionDTO> {
        return this.http.post<IntercambioConversionDTO>(this.url('/recibidos/' + key + '/convertir'), dto ?? {});
    }

    enviarAcuse(key: string, dto?: IntercambioAcuseRequest): Observable<IntercambioEnvioDTO> {
        return this.http.post<IntercambioEnvioDTO>(this.url('/recibidos/' + key + '/acuse'), dto ?? {});
    }

    listarMapeos(filtro?: IntercambioFilterDTO): Observable<IntercambioMapeoDTO[]> {
        return this.http.post<IntercambioMapeoDTO[]>(this.url('/mapeos/list'), filtro ?? {});
    }

    obtenerMapeo(key: string): Observable<IntercambioMapeoDTO> {
        return this.http.get<IntercambioMapeoDTO>(this.url('/mapeos/' + key));
    }

    guardarMapeo(dto: IntercambioMapeoDTO): Observable<IntercambioMapeoDTO> {
        return this.http.post<IntercambioMapeoDTO>(this.url('/mapeos'), dto);
    }

    activarMapeo(key: string): Observable<IntercambioMapeoDTO> {
        return this.http.post<IntercambioMapeoDTO>(this.url('/mapeos/' + key + '/activar'), {});
    }

    inactivarMapeo(key: string): Observable<IntercambioMapeoDTO> {
        return this.http.post<IntercambioMapeoDTO>(this.url('/mapeos/' + key + '/inactivar'), {});
    }

    listarConversiones(filtro?: IntercambioFilterDTO): Observable<IntercambioConversionDTO[]> {
        return this.http.post<IntercambioConversionDTO[]>(this.url('/conversiones/list'), filtro ?? {});
    }

    generarUrlOauth(dto: IntercambioOauthUrlRequest): Observable<IntercambioOauthTokenDTO> {
        return this.http.post<IntercambioOauthTokenDTO>(this.url('/oauth/url'), dto);
    }

    intercambiarOauth(dto: IntercambioOauthIntercambioRequest): Observable<IntercambioOauthTokenDTO> {
        return this.http.post<IntercambioOauthTokenDTO>(this.url('/oauth/intercambiar'), dto);
    }
}
