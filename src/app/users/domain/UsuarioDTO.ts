import { BasicDTO } from 'app/shared/shared.domain';

export class UsuarioDTO extends BasicDTO {
  identificacion: string;
  nombre: string;
  imagen: string;
  correo: string;
  telefono: string;
  codigo?: string;
}
