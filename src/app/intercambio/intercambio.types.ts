export interface IntercambioIdentidadDTO {
    llaveTabla?: string;
    codigo: string;
    identificador?: string;
    nombre: string;
    correo?: string;
    estado?: string;
    fechaCreacion?: string;
    fechaActualizacion?: string;
}

export interface IntercambioSocioDTO {
    llaveTabla?: string;
    codigo?: string;
    nombre: string;
    identificador?: string;
    correo: string;
    esEmisor?: boolean;
    esReceptor?: boolean;
    estado?: string;
    fechaCreacion?: string;
    fechaActualizacion?: string;
}

export interface IntercambioBuzonDTO {
    llaveTabla?: string;
    nombre: string;
    proveedor: string;
    correo: string;
    servidorImap?: string;
    puertoImap?: number;
    autenticacion?: string;
    usuario?: string;
    clave?: string;
    claveConfigurada?: boolean;
    oauthClienteId?: string;
    oauthClienteSecreto?: string;
    oauthRefreshToken?: string;
    oauthConfigurado?: boolean;
    carpeta?: string;
    activo?: boolean;
    ultimoUid?: number;
    ultimoUidValidez?: number;
    ultimaRevision?: string;
    ultimoError?: string;
    estado?: string;
    fechaCreacion?: string;
    fechaActualizacion?: string;
}

export interface IntercambioProveedorDTO {
    codigo: string;
    nombre: string;
    servidorImap?: string;
    puertoImap?: number;
    autenticaciones: string[];
    oauthProveedor?: string;
    nota?: string;
    requiereOauth?: boolean;
}

export interface IntercambioPerfilSalidaCampoDTO {
    llaveTabla?: string;
    perfil?: string;
    campo: string;
    codigo: string;
    etiqueta?: string;
    tipo?: string;
    orden?: number;
    codigoProducto?: string;
    codigoCantidad?: string;
    codigoValorUnitario?: string;
    codigoValorTotal?: string;
}

export interface IntercambioPerfilSalidaDTO {
    llaveTabla?: string;
    nombre: string;
    plantilla: string;
    plantillaNombre?: string;
    tipoDocumento: string;
    autoEnvio?: boolean;
    estadoEnvio?: string;
    correoDestino?: string;
    estado?: string;
    fechaCreacion?: string;
    fechaActualizacion?: string;
    campos?: IntercambioPerfilSalidaCampoDTO[];
}

export interface IntercambioEnvioDTO {
    llaveTabla?: string;
    perfil?: string;
    perfilNombre?: string;
    documento?: string;
    documentoNombre?: string;
    plantilla?: string;
    tipoDocumento?: string;
    idMensaje?: string;
    socio?: string;
    socioNombre?: string;
    correoDestino?: string;
    asunto?: string;
    hash?: string;
    xml?: string;
    estado?: string;
    error?: string;
    intentos?: number;
    usuario?: string;
    fechaCreacion?: string;
    fechaEnvio?: string;
}

export interface IntercambioCampoDTO {
    codigo: string;
    etiqueta?: string;
    tipo?: string;
    valor?: string;
}

export interface IntercambioDetalleDTO {
    secuencia?: number;
    campos: IntercambioCampoDTO[];
}

export interface IntercambioAdjuntoDTO {
    nombre?: string;
    tipo?: string;
    contenido?: string;
}

export interface IntercambioMensajeDTO {
    id?: string;
    tipoDocumento?: string;
    fecha?: string;
    hash?: string;
    hashCalculado?: string;
    hashValido?: boolean;
    emisor?: { codigo?: string; identificador?: string; nombre?: string; correo?: string };
    receptor?: { codigo?: string; identificador?: string; nombre?: string; correo?: string };
    campos?: IntercambioCampoDTO[];
    detalle?: IntercambioDetalleDTO[];
    adjuntos?: IntercambioAdjuntoDTO[];
}

export interface IntercambioRecibidoDTO {
    llaveTabla?: string;
    idMensaje?: string;
    hash?: string;
    hashCalculado?: string;
    hashValido?: boolean;
    tipoDocumento?: string;
    fechaMensaje?: string;
    emisorCodigo?: string;
    emisorIdentificador?: string;
    emisorNombre?: string;
    emisorCorreo?: string;
    receptorCodigo?: string;
    receptorIdentificador?: string;
    receptorCorreo?: string;
    asunto?: string;
    remitenteCorreo?: string;
    buzon?: string;
    buzonNombre?: string;
    buzonCorreo?: string;
    uidCorreo?: number;
    carpeta?: string;
    xml?: string;
    estado?: string;
    motivo?: string;
    socio?: string;
    socioNombre?: string;
    emisorRegistrado?: boolean;
    origen?: string;
    fechaRecepcion?: string;
    fechaProcesamiento?: string;
    fechaCreacion?: string;
    duplicado?: boolean;
    campos?: IntercambioCampoDTO[];
    detalle?: IntercambioDetalleDTO[];
    adjuntos?: IntercambioAdjuntoDTO[];
}

export interface IntercambioMapeoCampoDTO {
    llaveTabla?: string;
    mapeo?: string;
    campo: string;
    codigo?: string;
    tipo: string;
    origen?: string;
    constante?: string;
    defecto?: string;
    mapa?: string;
    formato?: string;
    parametros?: string;
    orden?: number;
}

export interface IntercambioMapeoDTO {
    llaveTabla?: string;
    nombre: string;
    emisor?: string;
    tipoDocumento: string;
    plantilla: string;
    plantillaNombre?: string;
    autoConvertir?: boolean;
    estado?: string;
    fechaCreacion?: string;
    fechaActualizacion?: string;
    campos?: IntercambioMapeoCampoDTO[];
}

export interface IntercambioConversionDTO {
    llaveTabla?: string;
    recibido?: string;
    mapeo?: string;
    mapeoNombre?: string;
    documento?: string;
    plantilla?: string;
    nombreDocumento?: string;
    estado?: string;
    error?: string;
    usuario?: string;
    fechaCreacion?: string;
}

export interface IntercambioFilterDTO {
    texto?: string;
    estado?: string;
    buzon?: string;
    tipoDocumento?: string;
    emisor?: string;
    recibido?: string;
    documento?: string;
    plantilla?: string;
    perfil?: string;
    limite?: number;
}

export interface IntercambioPlantillaDTO {
    llaveTabla?: string;
    codigo?: string;
    nombre?: string;
    tipo?: string;
    estado?: string;
}

export interface IntercambioEnvioRequest {
    perfil: string;
    documento: string;
    correoDestino?: string;
    asunto?: string;
}

export interface IntercambioSubidaRequest {
    xml: string;
    buzon?: string;
}

export interface IntercambioConversionRequest {
    mapeo?: string;
}

export interface IntercambioAcuseRequest {
    mensaje?: string;
}

export interface IntercambioOauthUrlRequest {
    proveedor: string;
    clienteId: string;
    redirectUri: string;
}

export interface IntercambioOauthIntercambioRequest {
    proveedor: string;
    clienteId: string;
    clienteSecreto: string;
    code: string;
    redirectUri: string;
}

export interface IntercambioOauthTokenDTO {
    proveedor?: string;
    url?: string;
    refreshToken?: string;
    accessToken?: string;
    expiresIn?: number;
}

export interface IntercambioRecepcionDTO {
    procesados: number;
    recibidos: number;
    rechazados: number;
    duplicados: number;
    mensajes?: IntercambioRecibidoDTO[];
}

export interface IntercambioOperacionDTO {
    exito?: boolean;
    mensaje?: string;
}
