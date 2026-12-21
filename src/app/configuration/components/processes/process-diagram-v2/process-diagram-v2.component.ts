import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { ProcesoEstadoDTO, ProcesoTransicionDTO } from 'app/document/document.types';
import { NodoArbolDTO } from '../../../domain/NodoArbolDTO';
import { ProcessStateFormComponent } from '../process-states/process-state-form/process-state-form.component';
import { ProcessTransitionFormComponent } from '../process-transitions/process-transition-form/process-transition-form.component';
import { ProcessDiagramDataService } from '../process-diagram-data.service';
import { ProcessDiagramDialogData, ProcessDiagramGraph, ProcessDiagramNode } from '../process-diagram.types';

cytoscape.use(dagre);

interface DagreLayoutOptions extends cytoscape.BaseLayoutOptions {
  name: 'dagre';
  animate: boolean;
  animationDuration: number;
  fit: boolean;
  padding: number;
  nodeDimensionsIncludeLabels: boolean;
  rankDir: 'TB';
  ranker: 'network-simplex';
  acyclicer: 'greedy';
  nodeSep: number;
  edgeSep: number;
  rankSep: number;
  dagreOptions: { disableOptimalOrderHeuristic: boolean };
  sort: (first: cytoscape.NodeSingular, second: cytoscape.NodeSingular) => number;
}

@Component({
  selector: 'app-process-diagram-v2',
  standalone: true,
  imports: [MatDialogModule],
  templateUrl: './process-diagram-v2.component.html',
  styleUrl: './process-diagram-v2.component.scss',
})
export class ProcessDiagramV2Component implements OnInit, AfterViewInit, OnDestroy {
  readonly data = inject<ProcessDiagramDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<ProcessDiagramV2Component>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly diagramService = inject(ProcessDiagramDataService);

  private container?: ElementRef<HTMLDivElement>;

  readonly graph = signal<ProcessDiagramGraph | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  private cy: Core | null = null;
  private resizeObserver?: ResizeObserver;
  private viewReady = false;

  ngOnInit(): void {
    this.loadGraph();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    if (this.container) this.observeContainer(this.container);
    const graph = this.graph();
    if (graph) this.renderGraph(graph);
  }

  @ViewChild('cytoscapeContainer')
  set cytoscapeContainer(element: ElementRef<HTMLDivElement> | undefined) {
    this.container = element;
    if (!element) {
      this.resizeObserver?.disconnect();
      this.resizeObserver = undefined;
      this.cy?.destroy();
      this.cy = null;
      return;
    }

    if (!this.viewReady) return;
    this.observeContainer(element);
    const graph = this.graph();
    if (graph) this.renderGraph(graph);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.cy?.destroy();
    this.cy = null;
  }

  loadGraph(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.diagramService.load(this.data.processId).subscribe({
      next: graph => {
        this.graph.set(graph);
        this.isLoading.set(false);
        if (this.viewReady) this.renderGraph(graph);
      },
      error: error => {
        this.errorMessage.set(this.readableError(error));
        this.isLoading.set(false);
      },
    });
  }

  zoomIn(): void {
    if (this.cy) this.cy.zoom(this.cy.zoom() * 1.2);
  }

  zoomOut(): void {
    if (this.cy) this.cy.zoom(this.cy.zoom() / 1.2);
  }

  fit(): void {
    this.cy?.fit(undefined, 40);
  }

  relayout(): void {
    if (!this.cy) return;
    this.cy.layout(this.layoutOptions()).run();
  }

  close(): void {
    this.dialogRef.close();
  }

  openState(node: ProcessDiagramNode): void {
    const state = node.source;
    if (!state?.llaveTabla) return;
    this.dialog.open(ProcessStateFormComponent, {
      width: '700px',
      maxWidth: '90vw',
      disableClose: true,
      data: { id: state.llaveTabla, processId: this.data.processId },
    }).afterClosed().subscribe((result: ProcesoEstadoDTO) => {
      if (result) this.loadGraph();
    });
  }

  openTransition(transition: NodoArbolDTO): void {
    if (!transition.llaveTabla) return;
    this.dialog.open(ProcessTransitionFormComponent, {
      width: '700px',
      maxWidth: '90vw',
      disableClose: true,
      data: { id: transition.llaveTabla, processId: this.data.processId },
    }).afterClosed().subscribe((result: ProcesoTransicionDTO) => {
      if (result) this.loadGraph();
    });
  }

  private renderGraph(graph: ProcessDiagramGraph): void {
    if (!this.container || !graph.nodes.length) return;
    this.cy?.destroy();

    const elements: ElementDefinition[] = [
      ...graph.nodes.map(node => ({
        data: {
          id: node.id,
          label: this.nodeLabel(node),
          kind: node.kind,
          order: node.order,
          sequence: node.sequence,
          documentStatus: node.documentStatus || '',
        },
      })),
      ...graph.edges.map(edge => ({
        data: {
          id: edge.id,
          source: edge.from,
          target: edge.to,
          label: edge.label,
        },
      })),
    ];

    this.cy = cytoscape({
      container: this.container.nativeElement,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'text-wrap': 'wrap',
            'text-max-width': '150px',
            'text-valign': 'center',
            'text-halign': 'center',
            'font-family': 'Inter, system-ui, sans-serif',
            'font-size': 12,
            'font-weight': 600,
            color: '#18364a',
            'background-color': '#ffffff',
            'border-color': '#9db4bb',
            'border-width': 2,
            width: 190,
            height: 96,
            padding: '12px',
            'overlay-opacity': 0,
          },
        },
        {
          selector: 'node[kind = "state"]',
          style: {
            shape: 'round-rectangle',
            'background-color': '#ffffff',
            'border-color': '#3f8d86',
          },
        },
        {
          selector: 'node[kind = "state"][documentStatus = "A"]',
          style: {
            'background-color': '#eff6ff',
            'border-color': '#3b82f6',
            color: '#1e3a8a',
          },
        },
        {
          selector: 'node[kind = "state"][documentStatus = "I"]',
          style: {
            'background-color': '#fff1f2',
            'border-color': '#e11d48',
            color: '#9f1239',
          },
        },
        {
          selector: 'node[kind = "state"][documentStatus = "C"]',
          style: {
            'background-color': '#ecfdf5',
            'border-color': '#16a34a',
            color: '#166534',
          },
        },
        {
          selector: 'node[kind = "decision"]',
          style: {
            shape: 'diamond',
            'background-color': '#fff8e8',
            'border-color': '#c18a32',
            width: 108,
            height: 92,
            'font-size': 11,
          },
        },
        {
          selector: 'node[kind = "iterator"]',
          style: {
            shape: 'hexagon',
            'background-color': '#f3edff',
            'border-color': '#8262bd',
            width: 156,
          },
        },
        {
          selector: 'node[kind = "api"]',
          style: {
            shape: 'cut-rectangle',
            'background-color': '#edf5ff',
            'border-color': '#4778aa',
          },
        },
        {
          selector: 'node[kind = "start"]',
          style: {
            shape: 'ellipse',
            label: 'INICIO',
            width: 66,
            height: 66,
            padding: '0px',
            color: '#ffffff',
            'font-size': 10,
            'background-color': '#183f46',
            'border-color': '#183f46',
          },
        },
        {
          selector: 'node:active',
          style: {
            'border-color': '#116d69',
            'border-width': 4,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2.5,
            'line-color': '#829da5',
            'target-arrow-color': '#557780',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'line-cap': 'round',
            label: 'data(label)',
            'font-family': 'Inter, system-ui, sans-serif',
            'font-size': 10,
            color: '#385660',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.94,
            'text-background-padding': '4px',
            'text-border-color': '#dbe5e7',
            'text-border-width': 1,
            'text-border-opacity': 1,
            'text-rotation': 'autorotate',
            'overlay-opacity': 0,
          },
        },
        {
          selector: 'edge:active',
          style: {
            width: 4,
            'line-color': '#117c77',
            'target-arrow-color': '#117c77',
          },
        },
      ],
      layout: this.layoutOptions(),
      minZoom: 0.25,
      maxZoom: 2.5,
      boxSelectionEnabled: false,
      autoungrabify: false,
    });

    this.cy.on('tap', 'node', event => {
      const node = graph.nodes.find(item => item.id === event.target.id());
      if (node?.source) this.openState(node);
    });
    this.cy.on('tap', 'edge', event => {
      const transition = graph.edges.find(item => item.id === event.target.id())?.source;
      if (transition) this.openTransition(transition);
    });
    requestAnimationFrame(() => this.cy?.resize());
  }

  private observeContainer(element: ElementRef<HTMLDivElement>): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(() => this.cy?.resize());
    this.resizeObserver.observe(element.nativeElement);
  }

  private layoutOptions(): DagreLayoutOptions {
    return {
      name: 'dagre',
      animate: true,
      animationDuration: 500,
      fit: true,
      padding: 48,
      nodeDimensionsIncludeLabels: true,
      rankDir: 'TB',
      ranker: 'network-simplex',
      acyclicer: 'greedy',
      nodeSep: 54,
      edgeSep: 24,
      rankSep: 82,
      dagreOptions: { disableOptimalOrderHeuristic: true },
      sort: (first, second) =>
        first.data('order') - second.data('order') ||
        first.data('sequence') - second.data('sequence'),
    };
  }

  private nodeLabel(node: ProcessDiagramNode): string {
    if (node.kind === 'start') return 'INICIO';
    const details = node.kind === 'state'
      ? node.documentStatusLabel
      : node.kindLabel;
    return [node.label, node.code, details].filter(Boolean).join('\n');
  }

  private readableError(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }
    return 'No se pudo cargar el diagrama. Intenta nuevamente.';
  }
}
