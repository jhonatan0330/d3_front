import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LocalStoreService } from 'app/shared/local-store.service';
import {
    ArchiveLoteDTO,
    ArchiveLoteFilterDTO,
    ArchiveMigrationRequest,
    ArchiveMigrationResponse,
    ArchivePreflightDTO,
    ArchivePreflightRequest,
    ArchiveProcesarPendientesRequest,
    ArchivePurgeRequest,
} from './archive.types';

@Injectable({ providedIn: 'root' })
export class ArchiveApi {
    private readonly http = inject(HttpClient);
    private readonly localStore = inject(LocalStoreService);

    private url(path: string): string {
        return this.localStore.getUrlAccess('/archive' + path);
    }

    preflight(request?: ArchivePreflightRequest): Observable<ArchivePreflightDTO> {
        return this.http.post<ArchivePreflightDTO>(this.url('/preflight'), request ?? {});
    }

    crearMigracion(request: ArchiveMigrationRequest): Observable<ArchiveMigrationResponse> {
        return this.http.post<ArchiveMigrationResponse>(this.url('/migrations'), request);
    }

    listarLotes(filter?: ArchiveLoteFilterDTO): Observable<ArchiveLoteDTO[]> {
        return this.http.post<ArchiveLoteDTO[]>(this.url('/lotes/list'), filter ?? {});
    }

    obtenerLote(key: string): Observable<ArchiveLoteDTO> {
        return this.http.get<ArchiveLoteDTO>(this.url('/lotes/' + encodeURIComponent(key)));
    }

    procesarLote(key: string): Observable<ArchiveLoteDTO> {
        return this.http.post<ArchiveLoteDTO>(this.url('/lotes/' + encodeURIComponent(key) + '/process'), {});
    }

    verificarLote(key: string): Observable<ArchiveLoteDTO> {
        return this.http.post<ArchiveLoteDTO>(this.url('/lotes/' + encodeURIComponent(key) + '/verify'), {});
    }

    purgarLote(key: string, request: ArchivePurgeRequest): Observable<ArchiveLoteDTO> {
        return this.http.post<ArchiveLoteDTO>(this.url('/lotes/' + encodeURIComponent(key) + '/purge'), request);
    }

    procesarPendientes(request: ArchiveProcesarPendientesRequest): Observable<ArchiveMigrationResponse> {
        return this.http.post<ArchiveMigrationResponse>(this.url('/procesar-pendientes'), request);
    }
}
