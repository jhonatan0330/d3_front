import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AccountDTO } from './domain/AccountDTO';
import { CatalogDTO } from './domain/CatalogDTO';
import { ManualDTO } from './domain/ManualDTO';
import { ResultMapDTO } from './domain/ResultMapDTO';
import { Voucher } from './domain/Voucher';
import { VoucherPrepareRequest } from './domain/VoucherPrepareRequest';
import { LocalStoreService } from 'app/shared/local-store.service';
import { SharedIdResponse } from 'app/shared/api-types';
import { IndicatorDTO } from './domain/IndicatorDTO';
import { TimeFrame } from './domain/TimeFrame';
import { AccountRecordDTO } from './domain/AccountRecordDTO';

@Injectable({ providedIn: 'root' })
export class AccountingService {
  private http = inject(HttpClient);
  private ls = inject(LocalStoreService);


  public currentCatalog: CatalogDTO;

  getVouchers(catalogId: string): Observable<ManualDTO[]> {
    return this.http.get<ManualDTO[]>(this.ls.getUrlAccess('/accounting/voucher/' + catalogId));
  }

  getVoucher(key: string): Observable<Voucher> {
    return this.http.get<Voucher>(this.ls.getUrlAccess('/accounting/voucher/one/' + key));
  }

  createManual(voucher: Voucher): Observable<ManualDTO> {
    return this.http.post<ManualDTO>(this.ls.getUrlAccess('/accounting/voucher/manual'), voucher);
  }

  updateManual(voucher: Voucher): Observable<ManualDTO> {
    return this.http.post<ManualDTO>(this.ls.getUrlAccess('/accounting/voucher/manual'), voucher);
  }

  updateVoucher(voucher: ManualDTO): Observable<ManualDTO> {
    return this.http.post<ManualDTO>(this.ls.getUrlAccess('/accounting/voucher/manual'), voucher);
  }

  deleteVoucher(key: string): Observable<ManualDTO> {
    return this.http.delete<ManualDTO>(this.ls.getUrlAccess('/accounting/voucher/manual/' + key));
  }

  getBalance(catalogId: string): Observable<ResultMapDTO[]> {
    return this.http.get<ResultMapDTO[]>(this.ls.getUrlAccess('/accounting/plan/balance/' + catalogId));
  }

  getResultMapByRange(
    accountId: string,
    startDate: string,
    endDate: string,
    level: number,
  ): Observable<ResultMapDTO[]> {
    const params = new HttpParams()
      .set('startDate', startDate)
      .set('endDate', endDate)
      .set('level', level);
    return this.http.get<ResultMapDTO[]>(
      this.ls.getUrlAccess('/accounting/plan/result-map/' + encodeURIComponent(accountId)),
      { params },
    );
  }

  getAccounts(catalogId: string, nameFilter: string | null = null): Observable<AccountDTO[]> {
    let params = '';
    if (nameFilter) { params = params + 'filter=' + nameFilter; }
    if (params.length !== 0) params = '?' + params;
    return this.http.get<AccountDTO[]>(this.ls.getUrlAccess('/accounting/plan/account/' + catalogId + params));
  }

  getAccount(catalog: string, key: string): Observable<AccountDTO> {
    return this.http.get<AccountDTO>(this.ls.getUrlAccess('/accounting/plan/account/' + catalog + '/' + key));
  }

  getCatalogs(): Observable<CatalogDTO[]> {
    return this.http.get<CatalogDTO[]>(this.ls.getUrlAccess('/accounting/plan/catalog'));
  }

  getCatalog(key: string): Observable<CatalogDTO> {
    return this.http.get<CatalogDTO>(this.ls.getUrlAccess('/accounting/plan/catalog/' + key));
  }


  getVoucherOfDocument(pPrepareVoucher: VoucherPrepareRequest): Observable<SharedIdResponse> {
    return this.http.post<SharedIdResponse>(this.ls.getUrlAccess('/accounting/voucher/document'),
      pPrepareVoucher
    );
  }

  generateVoucher(pPrepareVoucher: VoucherPrepareRequest): Observable<SharedIdResponse> {
    return this.http.post<SharedIdResponse>(
      this.ls.getUrlAccess('/accounting/voucher/generate-voucher'),
      pPrepareVoucher
    );
  }

  getIndicadores(filter: string | null = null): Observable<IndicatorDTO[]> {
    const params = filter ? '?filter=' + encodeURIComponent(filter) : '';
    return this.http.get<IndicatorDTO[]>(this.ls.getUrlAccess('/accounting/indicators' + params));
  }

  getIndicador(key: string): Observable<IndicatorDTO> {
    return this.http.get<IndicatorDTO>(this.ls.getUrlAccess('/accounting/indicators/' + key));
  }

  getResultadoIndicador(key: string, periodo: string): Observable<ResultMapDTO> {
    return this.http.get<ResultMapDTO>(
      this.ls.getUrlAccess('/accounting/indicators/' + key + '/result/' + periodo),
    );
  }

  getTablaIndicador(key: string, periodo: string): Observable<AccountRecordDTO[]> {
    return this.http.get<AccountRecordDTO[]>(
      this.ls.getUrlAccess('/accounting/indicators/' + key + '/table/' + periodo),
    );
  }

}


