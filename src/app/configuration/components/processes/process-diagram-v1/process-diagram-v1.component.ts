import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { BpmCanvasComponent } from '../../bpm-canvas/bpm-canvas.component';
import { ProcessStateFormComponent } from '../process-states/process-state-form/process-state-form.component';
import { ProcessTransitionFormComponent } from '../process-transitions/process-transition-form/process-transition-form.component';
import { ProcessDiagramDataService } from '../process-diagram-data.service';
import { ProcessDiagramDialogData, ProcessDiagramGraph } from '../process-diagram.types';
import { BpmCanvasEdge, BpmCanvasNode } from '../../bpm-canvas/bpm-canvas.types';
import { ProcesoEstadoDTO, ProcesoTransicionDTO } from 'app/document/document.types';
import { NodoArbolDTO } from '../../../domain/NodoArbolDTO';

@Component({
  selector: 'app-process-diagram-v1',
  standalone: true,
  imports: [MatDialogModule, BpmCanvasComponent],
  templateUrl: './process-diagram-v1.component.html',
  styleUrl: './process-diagram-v1.component.scss',
})
export class ProcessDiagramV1Component implements OnInit {
  readonly data = inject<ProcessDiagramDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<ProcessDiagramV1Component>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly diagramService = inject(ProcessDiagramDataService);

  readonly graph = signal<ProcessDiagramGraph | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly legend = [
    { icon: 'state', label: 'Estado' },
    { icon: 'diamond', label: 'Decisión / iterador' },
    { icon: 'transition', label: 'Transición' },
  ];

  ngOnInit(): void {
    this.loadGraph();
  }

  loadGraph(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.diagramService.load(this.data.processId).subscribe({
      next: graph => {
        this.graph.set(graph);
        this.isLoading.set(false);
      },
      error: error => {
        this.errorMessage.set(this.readableError(error));
        this.isLoading.set(false);
      },
    });
  }

  onNodeActivated(node: BpmCanvasNode): void {
    const state = node.source as NodoArbolDTO | undefined;
    if (!node.shape || !state?.llaveTabla) return;
    this.dialog.open(ProcessStateFormComponent, {
      width: '700px',
      maxWidth: '90vw',
      disableClose: true,
      data: { id: state.llaveTabla, processId: this.data.processId },
    }).afterClosed().subscribe((result: ProcesoEstadoDTO) => {
      if (result) this.loadGraph();
    });
  }

  onEdgeActivated(edge: BpmCanvasEdge): void {
    const transition = edge.source as NodoArbolDTO | undefined;
    if (!transition?.llaveTabla) return;
    this.dialog.open(ProcessTransitionFormComponent, {
      width: '700px',
      maxWidth: '90vw',
      disableClose: true,
      data: { id: transition.llaveTabla, processId: this.data.processId },
    }).afterClosed().subscribe((result: ProcesoTransicionDTO) => {
      if (result) this.loadGraph();
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  private readableError(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }
    return 'No se pudo cargar el diagrama. Intenta nuevamente.';
  }
}
