import { BasicDTO } from 'app/shared/shared.domain';

export class AccountRecordDTO extends BasicDTO {
  catalogCode?: string;
  voucher?: string;
  account?: string;
  accountName?: string;
  accountCode?: string;
  note?: string;
  factDate?: string | Date | null;
  positive?: number;
  negative?: number;
  value?: number;
  mainDocument?: string;
  mainDocumentName?: string;
  accountLink?: string;
  type?: string;
}
