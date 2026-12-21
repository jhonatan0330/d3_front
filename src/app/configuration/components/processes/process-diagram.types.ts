import { BpmCanvasEdge, BpmCanvasNode } from '../bpm-canvas/bpm-canvas.types';
import { NodoArbolDTO } from '../../domain/NodoArbolDTO';

export type ProcessDiagramNodeKind = 'state' | 'decision' | 'iterator' | 'api' | 'start';

export interface ProcessDiagramNode {
  id: string;
  label: string;
  code: string;
  kind: ProcessDiagramNodeKind;
  kindLabel: string;
  order: number;
  sequence: number;
  documentStatus?: string;
  documentStatusLabel?: string;
  source?: NodoArbolDTO;
}

export interface ProcessDiagramEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  source: NodoArbolDTO;
}

export interface ProcessDiagramGraph {
  processName: string;
  processCode: string;
  nodes: ProcessDiagramNode[];
  edges: ProcessDiagramEdge[];
  canvasNodes: BpmCanvasNode[];
}

export interface ProcessDiagramDialogData {
  processId: string;
  processName?: string;
  processCode?: string;
}

export const PROCESS_DIAGRAM_START_ID = 'process-diagram-start';

export function toCanvasEdges(edges: ProcessDiagramEdge[]): BpmCanvasEdge[] {
  return edges.map(edge => ({
    id: edge.id,
    from: edge.from,
    to: edge.to,
    label: edge.label || undefined,
    color: '#527b83',
    source: edge.source,
  }));
}
