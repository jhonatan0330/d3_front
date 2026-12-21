import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, map } from 'rxjs';
import { DocumentApi } from 'app/document/document.api';
import { PedidoVentaDTO, PedidoVentaFilterDTO } from 'app/document/document.types';

@Injectable()
export class ProcesoMultipleSearchService {
  private readonly api = inject(DocumentApi);
  private readonly loadingState = signal(false);

  readonly isLoading = this.loadingState.asReadonly();
  dataProvider: PedidoVentaDTO[] | undefined;
  searchPageResult: { page: number; hasMore: boolean } | null = null;

  addAvailable(document: PedidoVentaDTO): void {
    this.dataProvider ??= [];
    this.dataProvider.unshift(document);
  }

  addAvailableIfMissing(document: PedidoVentaDTO): void {
    this.dataProvider ??= [];
    if (!this.dataProvider.some((item) => item.llaveTabla === document.llaveTabla)) {
      this.dataProvider.unshift(document);
    }
  }

  removeAvailable(document: PedidoVentaDTO): void {
    const index = this.dataProvider?.indexOf(document) ?? -1;
    if (index >= 0) {
      this.dataProvider?.splice(index, 1);
    }
  }

  search(
    filter: PedidoVentaFilterDTO,
    page: number,
    pageSize: number,
  ): Observable<PedidoVentaDTO[]> {
    if (page === 1) {
      this.dataProvider = [];
      this.searchPageResult = { page: 1, hasMore: false };
    }

    this.loadingState.set(true);

    return this.api.listarDocumentos(filter).pipe(
      map((documents) => {
        const pageResults = documents ?? [];
        const results = page === 1
          ? pageResults
          : (this.dataProvider ?? []).concat(pageResults);
        this.dataProvider = results;
        this.searchPageResult = {
          page,
          hasMore: pageResults.length === pageSize,
        };
        return results;
      }),
      finalize(() => this.loadingState.set(false)),
    );
  }
}
