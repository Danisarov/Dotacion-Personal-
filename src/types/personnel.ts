export interface PersonnelRecord {
  id: number;
  sheetRow?: number;
  rut: string;
  nombre: string;
  codigo: string;
  centro_costo: string;
  cod_cargo: string;
  cargo: string;
}

export interface SheetTab {
  sheetId: number;
  title: string;
  rowCount: number;
}

export interface ConnectedSheet {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetId: number;
  sheetTitle: string;
  spreadsheetUrl: string;
  hasHeaderRow: boolean;
}

export type PendingMutation =
  | {
      type: 'update';
      record: PersonnelRecord;
      previousRecord: PersonnelRecord;
    }
  | {
      type: 'delete';
      record: PersonnelRecord;
    }
  | {
      type: 'createSheet';
      title: string;
    };
