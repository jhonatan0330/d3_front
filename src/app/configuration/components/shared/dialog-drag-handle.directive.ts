import { DestroyRef, Directive, ElementRef, HostBinding, HostListener, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialogRef } from '@angular/material/dialog';

interface DialogDragState {
    pointerId: number;
    startX: number;
    startY: number;
    translateX: number;
    translateY: number;
    left: number;
    right: number;
    top: number;
    bottom: number;
    pane: HTMLElement;
}

@Directive({
    selector: '[configurationDialogDragHandle]',
    standalone: true,
})
export class DialogDragHandleDirective {
    private readonly elementRef = inject(ElementRef<HTMLElement>);
    private readonly dialogRef = inject<MatDialogRef<unknown>>(MatDialogRef, { optional: true });
    private readonly destroyRef = inject(DestroyRef);
    private dragState: DialogDragState | null = null;

    @HostBinding('style.cursor')
    protected cursor = 'grab';

    @HostBinding('style.touchAction')
    protected touchAction = 'none';

    constructor() {
        this.dialogRef?.keydownEvents()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(event => {
                if (event.key !== 'Escape') return;

                event.preventDefault();
                event.stopPropagation();
                this.dialogRef?.close();
            });
    }

    @HostListener('pointerdown', ['$event'])
    onPointerDown(event: PointerEvent): void {
        if (event.button !== 0 || (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, [contenteditable="true"]'))) {
            return;
        }

        const pane = this.elementRef.nativeElement.closest('.cdk-overlay-pane');
        if (!(pane instanceof HTMLElement)) return;

        const rect = pane.getBoundingClientRect();
        const translate = getComputedStyle(pane).translate.split(/\s+/);
        const translateX = Number.parseFloat(translate[0]) || 0;
        const translateY = Number.parseFloat(translate[1]) || 0;

        this.dragState = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            translateX,
            translateY,
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            pane,
        };
        this.elementRef.nativeElement.setPointerCapture(event.pointerId);
        event.preventDefault();
    }

    @HostListener('pointermove', ['$event'])
    onPointerMove(event: PointerEvent): void {
        const state = this.dragState;
        if (!state || state.pointerId !== event.pointerId) return;

        const deltaX = Math.min(Math.max(event.clientX - state.startX, -state.left), window.innerWidth - state.right);
        const deltaY = Math.min(Math.max(event.clientY - state.startY, -state.top), window.innerHeight - state.bottom);
        state.pane.style.translate = `${state.translateX + deltaX}px ${state.translateY + deltaY}px`;
    }

    @HostListener('pointerup', ['$event'])
    @HostListener('pointercancel', ['$event'])
    onPointerEnd(event: PointerEvent): void {
        if (this.dragState?.pointerId !== event.pointerId) return;

        if (this.elementRef.nativeElement.hasPointerCapture(event.pointerId)) {
            this.elementRef.nativeElement.releasePointerCapture(event.pointerId);
        }
        this.dragState = null;
    }
}
