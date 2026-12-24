export class BasicDTO {
  llaveTabla: string;
  estado: string;
}
export class BasicParamDTO extends BasicDTO {
  propiedades: PropiedadDTO[];
}

export class BasicFilterDTO {
  paginacionRegistroInicial: number;
  paginacionRegistroFinal: number;
  filtroParametro: string;
  llaveTabla: string;
  estado: string;
}

export class BasicNodoDTO extends BasicParamDTO {
  nodoSuperior: string;
  nombre: string;
  codigo: string;
  imagen: string;
  prioridad: number;
  tipo: string;
  nodoSuperiorNombre: string;
}

export class BasicNodoFilter extends BasicFilterDTO {
  nodoSuperior: string;
  nombre: string;
  codigo: string;
  tipo: string;
}




export class PropiedadDTO extends BasicDTO {
  propiedadValor: string;
  tipo: string;
  nombre: string;
  key: string;
  campo: string;
  valor: string;
  texto: string;
  codigo: string;
  motivo: string;
  relaciones: number;
  imagen: string;
  rol?: string;
  rolNombre?: string;
  rolExcluyente?: string;
  rolExcluyenteNombre?: string;
  fechaInicial?: string;
  fechaFinal?: string;
  usuario?: string;
  usuarioNombre?: string;
  usuarioExcluyente?: string;
  usuarioExcluyenteNombre?: string;
  bloqueo?: string;
  fechaDefinicion?: Date;
  fechaImplementacion?: Date;
  fechaEliminacion?: Date;
  usuarioCreacion?: string;
  usuarioEliminacion?: string;
  relacionesInternas?: RelacionInternaDTO[];
}

export class PropiedadValorDefinidoDTO extends BasicDTO {
  static readonly PROCESO = 'P';
  static readonly ESTADO = 'A';
  static readonly TRANSICION = 'T';
  static readonly PLANTILLA = 'L';
  static readonly CAMPO = 'C';
  static readonly REPORTE = 'E';
  static readonly ORGANIZACION = 'O';
  static readonly API_SERVICE = 'W';
  static readonly CATALOG = 'G';
  static readonly ACCOUNT = 'K';
  static readonly INDICATOR = 'I';

  origen: string;
  origenCategoria: string;
  codigo: string;
  nombre: string;
  grupo: string;
  textOculto: boolean;
  necesitaDesarrollo: boolean;
  incluirPreloadOrigen: boolean;
  multiple: boolean;
  pideRol: boolean;
  pideTiempoBloqueo: boolean;
  propiedadBoolean: boolean;
  pideUsuario: boolean;
  usoMotivo: string;
  imagen: string;
  usoRelaciones: string;
  valoresPermitidos: string;
  pideFechas: boolean;
  privada: boolean;
}

export type TipoValidacionPropiedad =
  | 'LIBRE'
  | 'VALORES_PERMITIDOS'
  | 'REGEX'
  | 'INTERNA_CAMPO'
  | 'INTERNA_PROCESO'
  | 'INTERNA_PLANTILLA'
  | 'INTERNA_REPORTE'
  | 'INTERNA_API'
  | 'INTERNA_USUARIO'
  | 'INTERNA_CATALOGO'
  | 'INTERNA_PRODUCTO'
  | 'INTERNA_TARIFARIO'
  | 'INTERNA_COLOR'
  | 'INTERNA_TEMPORIZADOR';

export const TIPO_VALIDACION_LABELS: Record<TipoValidacionPropiedad, string> = {
  LIBRE: 'Libre',
  VALORES_PERMITIDOS: 'Opciones permitidas',
  REGEX: 'Expresión regular',
  INTERNA_CAMPO: 'Interna: Campo',
  INTERNA_PROCESO: 'Interna: Proceso',
  INTERNA_PLANTILLA: 'Interna: Plantilla',
  INTERNA_REPORTE: 'Interna: Reporte',
  INTERNA_API: 'Interna: API',
  INTERNA_USUARIO: 'Interna: Usuario',
  INTERNA_CATALOGO: 'Interna: Catálogo',
  INTERNA_PRODUCTO: 'Interna: Producto',
  INTERNA_TARIFARIO: 'Interna: Tarifario',
  INTERNA_COLOR: 'Interna: Color',
  INTERNA_TEMPORIZADOR: 'Interna: Temporizador',
};

export const OPCIONES_TIPO_VALIDACION: TipoValidacionPropiedad[] = [
  'LIBRE',
  'VALORES_PERMITIDOS',
  'REGEX',
  'INTERNA_CAMPO',
  'INTERNA_PROCESO',
  'INTERNA_PLANTILLA',
  'INTERNA_REPORTE',
  'INTERNA_API',
  'INTERNA_USUARIO',
  'INTERNA_CATALOGO',
  'INTERNA_PRODUCTO',
  'INTERNA_TARIFARIO',
  'INTERNA_COLOR',
  'INTERNA_TEMPORIZADOR',
];

export function tipoValidacionPropiedad(valoresPermitidos?: string | null): TipoValidacionPropiedad {
  const texto = (valoresPermitidos ?? '').trim();
  if (!texto || texto.toUpperCase() === 'LIBRE') return 'LIBRE';
  if (texto.startsWith('INTERNA:')) {
    const sufijo = texto.substring('INTERNA:'.length).trim().toUpperCase();
    const tipo = `INTERNA_${sufijo}` as TipoValidacionPropiedad;
    return TIPO_VALIDACION_LABELS[tipo] ? tipo : 'LIBRE';
  }
  if (texto.startsWith('OPCIONES:')) return 'VALORES_PERMITIDOS';
  if (texto.startsWith('REGEX:')) return 'REGEX';
  const partes = texto.split(';;');
  const esOpciones = partes.every((parte) => {
    const posicionIgual = parte.indexOf('=');
    return posicionIgual > 0
      && parte.substring(0, posicionIgual).trim() !== ''
      && parte.substring(posicionIgual + 1).trim() !== '';
  });
  return esOpciones ? 'VALORES_PERMITIDOS' : 'REGEX';
}

export function etiquetaValidacionPropiedad(valoresPermitidos?: string | null): string {
  return TIPO_VALIDACION_LABELS[tipoValidacionPropiedad(valoresPermitidos)];
}

export class PropiedadFilterDTO extends BasicFilterDTO {
  propiedadValor: string;
  tipo: string;
  nombre: string;
  key: string;
  campo: string;
}

export class PropiedadValorDefinidoFilterDTO extends BasicFilterDTO {
  origen: string;
  origenCategoria: string;
  codigo: string;
  nombre: string;
  grupo: string;
}

export class PropiedadCampoDTO extends BasicDTO {
    cambioCreacion: string;
    campo: string;
    fechaDefinicion: Date | null;
    fechaImplementacion: Date | null;
    key: string;
    motivo: string;
    nombre: string;
    propiedadValor: string;
    tipo: string;
    valor: string;
    texto?: string;
    codigo: string;
    relaciones: number;
    bloqueo: string;
    fechaFinal: string;
    fechaInicial: string;
    rol: string;
    rolNombre: string;
    rolExcluyente: string;
    rolExcluyenteNombre: string;
    usuario: string;
    usuarioNombre: string;
    usuarioExcluyente: string;
    usuarioExcluyenteNombre: string;
    imagen: string;
}

export class RelacionInternaDTO extends BasicDTO {
    propiedad: string;
    propiedadNombre: string;
    plantilla: string;
    plantillaNombre: string;
    campo: string;
    campoNombre: string;
    auxiliar: string;
    fechaInicio?: string;
}

export class RelacionInternaFilterDTO extends BasicFilterDTO {
    propiedad: string;
    propiedadNombre: string;
    plantilla: string;
    plantillaNombre: string;
    campo: string;
    campoNombre: string;
    auxiliar: string;
}