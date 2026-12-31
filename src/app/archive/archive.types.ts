export interface ArchivePreflightRequest {
    destino?: string;
}

export interface ArchivePreflightDTO {
    destinoConfigurado?: boolean;
    destinoConecta?: boolean;
    urlSegura?: string;
    tablasFaltantesDestino?: string[];
    tablasFaltantesOrigen?: string[];
    diferenciasColumnas?: string[];
    referenciasBloqueantes?: string[];
    purgeAuto?: boolean;
    tamanoLote?: number;
    tamanoPaginaCopia?: number;
    tamanoPaginaPurga?: number;
    pausaCopiaMs?: number;
    pausaPurgaMs?: number;
    mensajes?: string[];
}

export interface ArchiveMigrationRequest {
    plantilla: string;
    destino: string;
    fechaInicio: string;
    fechaFin: string;
    tamanoLote?: number;
    procesarAhora?: boolean;
    purgaAuto?: boolean;
}

export interface ArchiveMigrationResponse {
    lotesCreados?: number;
    documentosSeleccionados?: number;
    loteKeys?: string[];
    procesandoEnSegundoPlano?: boolean;
    mensaje?: string;
}

export interface ArchiveLoteFilterDTO {
    key?: string;
    plantilla?: string;
    state?: string;
    fechaCreacionDesde?: string;
    fechaCreacionHasta?: string;
    startRow?: number;
    endRow?: number;
    offset?: number;
    limit?: number;
}

export interface ArchiveLoteDTO {
    key: string;
    plantilla?: string;
    destinoUrl?: string;
    fechaInicio?: string;
    fechaFin?: string;
    state?: string;
    cantidadDocumentos?: number;
    documentosPendientes?: number;
    documentosCopiados?: number;
    documentosVerificados?: number;
    documentosPurgados?: number;
    ultimaLlave?: string;
    ultimoError?: string;
    purgaAuto?: boolean;
    usuarioCreacion?: string;
    fechaCreacion?: string;
    fechaActualizacion?: string;
}

export interface ArchivePurgeRequest {
    confirmar: boolean;
}

export interface ArchiveProcesarPendientesRequest {
    cantidadLotes?: number;
    purgaAuto?: boolean;
    procesarEnSegundoPlano?: boolean;
}
