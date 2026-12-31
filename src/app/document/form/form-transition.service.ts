import { Injectable, inject } from '@angular/core';
import { DocumentoPlantillaDTO, PedidoVentaDTO, ProcesoEstadoDTO, ProcesoTransicionDTO } from 'app/document/document.types';
import { TemplateService } from 'app/document/service/template.service';
import { PlantillaHelper } from 'app/shared/plantilla-helper';

@Injectable({ providedIn: 'root' })
export class FormTransitionService {
  private templateService = inject(TemplateService);

  getTransitionsOfTemplate(
    pTemplate: DocumentoPlantillaDTO,
    pState: string,
    pDocumentTransition: PedidoVentaDTO,
    pIsVinculo: boolean = false
  ): ProcesoTransicionDTO[] {
    if (!pTemplate?.estados || pTemplate.estados.length === 0) return [];

    const _stateElement = this.findState(pTemplate, pState);
    if (!_stateElement?.transiciones?.length) return [];

    const result: ProcesoTransicionDTO[] = [];
    for (const _transition of _stateElement.transiciones) {
      if (!_transition.plantilla) continue;
      const _templateTransition = this.templateService.getTemplate(_transition.plantilla);
      if (!_templateTransition || PlantillaHelper.isEmpty(_templateTransition.propiedades, PlantillaHelper.PERMISO_PLANTILLA_CREAR)) continue;
      if (!_transition || !PlantillaHelper.isEmpty(_transition.propiedades, PlantillaHelper.TRANSICION_OCULTA)) continue;
      if (pIsVinculo && PlantillaHelper.isEmpty(_transition.propiedades, PlantillaHelper.TRANSICION_VISIBLE_VINCULO)) continue;

      const t: ProcesoTransicionDTO = new ProcesoTransicionDTO();
      t.imagen = _templateTransition.imagen;
      t.plantilla = _templateTransition.llaveTabla;
      t.plantillaNombre = _transition.plantillaNombre || _templateTransition.nombre;
      t.nombre = _transition.nombre;
      t.estadoPartida = _transition.estadoPartida || _stateElement.llaveTabla || _stateElement.estadoDocumento;
      t.estadoPartidaNombre = _transition.estadoPartidaNombre || _stateElement.nombre;
      t.estadoPartidaOrden = _transition.estadoPartidaOrden;
      t.estadoLLegada = _transition.estadoLLegada;
      t.estadoLlegadaNombre = _transition.estadoLlegadaNombre;
      t.estadoLlegadaTipo = _transition.estadoLlegadaTipo;
      t.estadoLlegadaOrden = _transition.estadoLlegadaOrden;
      t.documentToTransition = pDocumentTransition;
      result.push(t);
    }
    return result;
  }

  getTransitionsBetweenStates(
    pTemplate: DocumentoPlantillaDTO,
    pSourceState: string,
    pTargetState: string,
    pDocumentTransition: PedidoVentaDTO,
  ): ProcesoTransicionDTO[] {
    const targetState = this.findState(pTemplate, pTargetState);
    if (!targetState) {
      return [];
    }

    return this.getTransitionsOfTemplate(pTemplate, pSourceState, pDocumentTransition)
      .filter(transition => {
        return this.matchesStateIdentifier(targetState, transition.estadoLLegada)
          || this.sameIdentifier(transition.estadoLlegadaNombre, targetState.nombre)
          || this.sameIdentifier(transition.estadoLlegadaNombre, targetState.codigo);
      });
  }

  private findState(template: DocumentoPlantillaDTO, stateId: string): ProcesoEstadoDTO | undefined {
    const states = template.estados ?? [];
    return states.find(state => this.sameIdentifier(state.llaveTabla, stateId))
      ?? states.find(state => this.sameIdentifier(state.codigo, stateId))
      ?? states.find(state => this.sameIdentifier(state.estadoDocumento, stateId))
      ?? states.find(state => this.sameIdentifier(state.nombre, stateId));
  }

  private matchesStateIdentifier(state: ProcesoEstadoDTO, stateId: string): boolean {
    return [
      state.llaveTabla,
      state.codigo,
      state.estadoDocumento,
      state.nombre,
    ].some(identifier => this.sameIdentifier(identifier, stateId));
  }

  private sameIdentifier(left: string | null | undefined, right: string | null | undefined): boolean {
    return !!left?.trim() && !!right?.trim()
      && left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
  }

}
