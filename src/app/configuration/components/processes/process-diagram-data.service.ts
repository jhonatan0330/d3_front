import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { TreeConfigService } from '../../configuracion.api';
import { NodoArbolDTO } from '../../domain/NodoArbolDTO';
import { PropiedadValorDefinidoDTO } from '../../../shared/shared.domain';
import { BpmCanvasNode } from '../bpm-canvas/bpm-canvas.types';
import {
  PROCESS_DIAGRAM_START_ID,
  ProcessDiagramEdge,
  ProcessDiagramGraph,
  ProcessDiagramNode,
  ProcessDiagramNodeKind,
  toCanvasEdges,
} from './process-diagram.types';

const STATE_TYPE_LABELS: Record<string, string> = {
  E: 'Estado',
  D: 'Decisión',
  R: 'Iterador',
  P: 'API',
};

const STATE_TYPE_KINDS: Record<string, ProcessDiagramNodeKind> = {
  E: 'state',
  D: 'decision',
  R: 'iterator',
  P: 'api',
};

const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  A: 'Activo',
  I: 'Inactivo',
  C: 'Finalizado',
};

@Injectable({ providedIn: 'root' })
export class ProcessDiagramDataService {
  private readonly treeConfigService = inject(TreeConfigService);

  load(processId: string): Observable<ProcessDiagramGraph> {
    return this.treeConfigService.getProcessForGraph(processId).pipe(
      map(root => this.createGraph(this.findProcess(root, processId) ?? root, processId)),
    );
  }

  private createGraph(process: NodoArbolDTO, processId: string): ProcessDiagramGraph {
    const processChildren = process.hijos || [];
    const states = processChildren.filter(
      child => child.categoria === PropiedadValorDefinidoDTO.ESTADO && !!child.llaveTabla,
    );
    const transitions = processChildren.filter(
      child => child.categoria === PropiedadValorDefinidoDTO.TRANSICION,
    );
    const idsByCode = new Map<string, string>();
    const nodes: ProcessDiagramNode[] = states.map((state, index) => {
      const id = `process-state-${index}`;
      if (state.codigo) idsByCode.set(state.codigo, id);
      const type = state.tipo || 'E';
      const kind = STATE_TYPE_KINDS[type] || 'state';
      const documentStatus = kind === 'state'
        ? (state as NodoArbolDTO & { estadoDocumento?: string }).estadoDocumento || state.att1
        : undefined;
      return {
        id,
        label: state.nombre || state.codigo || state.llaveTabla,
        code: state.codigo || '',
        kind,
        kindLabel: STATE_TYPE_LABELS[type] || type,
        order: typeof state.prioridad === 'number' ? state.prioridad : index + 1,
        sequence: index,
        documentStatus,
        documentStatusLabel: kind === 'state'
          ? DOCUMENT_STATUS_LABELS[documentStatus || ''] || 'Estado documental sin definir'
          : undefined,
        source: state,
      };
    });

    const edges: ProcessDiagramEdge[] = [];
    const edgeIds = new Set<string>();
    transitions.forEach((transition, index) => {
      const destination = transition.att3 ? idsByCode.get(transition.att3) : undefined;
      if (!destination) return;
      const origin = transition.att2 ? idsByCode.get(transition.att2) : undefined;
      if (transition.att2 && !origin) return;
      const id = transition.llaveTabla || `process-transition-${index}`;
      if (edgeIds.has(id)) return;
      edgeIds.add(id);
      edges.push({
        id,
        from: origin || PROCESS_DIAGRAM_START_ID,
        to: destination,
        label: transition.nombre || '',
        source: transition,
      });
    });

    if (edges.some(edge => edge.from === PROCESS_DIAGRAM_START_ID)) {
      nodes.unshift({
        id: PROCESS_DIAGRAM_START_ID,
        label: 'Inicio',
        code: '',
        kind: 'start',
        kindLabel: 'Inicio',
        order: 0,
        sequence: -1,
      });
    }

    const canvasNodes = this.createCanvasNodes(process, processId, nodes, edges);
    return {
      processName: process.nombre || process.codigo || processId,
      processCode: process.codigo || '',
      nodes,
      edges,
      canvasNodes,
    };
  }

  private createCanvasNodes(
    process: NodoArbolDTO,
    processId: string,
    graphNodes: ProcessDiagramNode[],
    graphEdges: ProcessDiagramEdge[],
  ): BpmCanvasNode[] {
    const children: BpmCanvasNode[] = graphNodes.map(node => {
      if (node.kind === 'start') {
        return {
          id: node.id,
          title: '',
          parentId: processId,
          shape: 'circle',
          shapeFill: '#173f46',
          order: -1,
        };
      }

      const state = node.source!;
      return {
        id: node.id,
        title: node.label,
        parentId: processId,
        metadata: [{
          label: 'Código',
          value: node.code || STATE_TYPE_LABELS[state.tipo || 'E'] || state.tipo || '',
        }],
        source: state,
        shape: node.kind === 'state' ? 'circle' : 'diamond',
        order: typeof state.prioridad === 'number' ? state.prioridad : undefined,
      };
    });

    return [
      {
        id: processId,
        title: process.nombre || process.codigo || processId,
        subtitle: process.codigo || undefined,
        parentId: null,
        metadata: [{ label: 'Estados', value: String(graphNodes.length) }],
        source: process,
        childEdges: toCanvasEdges(graphEdges),
      },
      ...children,
    ];
  }

  private findProcess(node: NodoArbolDTO | null | undefined, processId: string): NodoArbolDTO | null {
    if (!node) return null;
    if (node.llaveTabla === processId) return node;
    for (const child of node.hijos || []) {
      const found = this.findProcess(child, processId);
      if (found) return found;
    }
    return null;
  }
}
