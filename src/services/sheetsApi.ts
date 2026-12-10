import { PersonnelRecord, SheetTab } from '../types/personnel';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Error ${res.status} al comunicarse con Google Sheets.`;
    try {
      const errData = await res.json();
      if (errData?.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new SheetsApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

interface SpreadsheetMetadataResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: {
    title: string;
  };
  sheets: Array<{
    properties: {
      sheetId: number;
      title: string;
      gridProperties?: {
        rowCount?: number;
      };
    };
  }>;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  tabs: SheetTab[];
}> {
  const data = await sheetsFetch<SpreadsheetMetadataResponse>(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties.rowCount)`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetTitle: data.properties?.title || 'Hoja sin título',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    tabs: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
    })),
  };
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function detectColumnIndexes(firstRow: string[]) {
  const normalized = firstRow.map(normalizeHeader);

  const findIdx = (candidates: string[]) =>
    normalized.findIndex((col) => candidates.some((c) => col === c || col.includes(c)));

  const rutIdx = findIdx(['rut', 'run', 'dni']);
  const nombreIdx = findIdx(['nombre', 'trabajador', 'persona', 'empleado', 'apellidos']);
  const codigoIdx = findIdx(['codcc', 'codigocc', 'codigo', 'cc']);
  const ccIdx = findIdx(['centrocosto', 'centrodecosto', 'nave', 'embarcacion', 'area']);
  const codCargoIdx = findIdx(['codcargo', 'codigocargo']);
  const cargoIdx = findIdx(['cargo', 'puesto', 'rol', 'funcion']);

  const looksLikeHeader = rutIdx !== -1 || nombreIdx !== -1 || cargoIdx !== -1;

  return {
    looksLikeHeader,
    colMap: {
      rut: rutIdx !== -1 ? rutIdx : 0,
      nombre: nombreIdx !== -1 ? nombreIdx : 1,
      codigo: codigoIdx !== -1 ? codigoIdx : 2,
      centro_costo: ccIdx !== -1 ? ccIdx : 3,
      cod_cargo: codCargoIdx !== -1 ? codCargoIdx : 4,
      cargo: cargoIdx !== -1 ? cargoIdx : 5,
    },
  };
}

export async function readSheetPersonnel(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<{
  records: PersonnelRecord[];
  hasHeaderRow: boolean;
}> {
  const safeRange = `'${sheetTitle.replace(/'/g, "''")}'!A1:Z2000`;
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(safeRange)}`,
    accessToken
  );

  const rows = data.values || [];
  if (rows.length === 0) {
    return { records: [], hasHeaderRow: false };
  }

  const { looksLikeHeader, colMap } = detectColumnIndexes(rows[0] || []);
  const startIndex = looksLikeHeader ? 1 : 0;

  const records: PersonnelRecord[] = [];
  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i] || [];
    const rut = (row[colMap.rut] || '').trim();
    const nombre = (row[colMap.nombre] || '').trim();
    const codigo = (row[colMap.codigo] || '').trim();
    const centro_costo = (row[colMap.centro_costo] || '').trim();
    const cod_cargo = (row[colMap.cod_cargo] || '').trim();
    const cargo = (row[colMap.cargo] || '').trim();

    if (!rut && !nombre && !centro_costo && !cargo) {
      continue;
    }

    records.push({
      id: i + 1,
      sheetRow: i + 1, // 1-based row number in Google Sheets
      rut,
      nombre,
      codigo,
      centro_costo,
      cod_cargo,
      cargo,
    });
  }

  return {
    records,
    hasHeaderRow: looksLikeHeader,
  };
}

export async function createRosterSpreadsheet(
  accessToken: string,
  title: string,
  initialRecords: PersonnelRecord[]
): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetId: number;
  sheetTitle: string;
}> {
  const tabTitle = 'Dotacion';
  const created = await sheetsFetch<SpreadsheetMetadataResponse>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: tabTitle,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  const values: string[][] = [
    ['RUT', 'NOMBRE', 'COD_CC', 'CENTRO_COSTO', 'COD_CARGO', 'CARGO'],
    ...initialRecords.map((r) => [
      r.rut,
      r.nombre,
      r.codigo,
      r.centro_costo,
      r.cod_cargo,
      r.cargo,
    ]),
  ];

  const range = `'${tabTitle}'!A1:F${values.length}`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      range
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }
  );

  return {
    spreadsheetId,
    spreadsheetTitle: created.properties?.title || title,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheetId,
    sheetTitle: tabTitle,
  };
}

export async function initializeSheetHeadersIfNeeded(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<void> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1:F1`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      range
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [['RUT', 'NOMBRE', 'COD_CC', 'CENTRO_COSTO', 'COD_CARGO', 'CARGO']],
      }),
    }
  );
}

export async function appendPersonToSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  person: Omit<PersonnelRecord, 'id'>
): Promise<{ updatedRange?: string }> {
  const safeSheet = `'${sheetTitle.replace(/'/g, "''")}'!A:F`;
  return sheetsFetch<{ updates?: { updatedRange?: string } }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      safeSheet
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            person.rut,
            person.nombre,
            person.codigo,
            person.centro_costo,
            person.cod_cargo,
            person.cargo,
          ],
        ],
      }),
    }
  ).then((res) => ({ updatedRange: res.updates?.updatedRange }));
}

export async function updatePersonInSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  person: PersonnelRecord
): Promise<void> {
  const safeSheet = `'${sheetTitle.replace(/'/g, "''")}'!A${rowNumber}:F${rowNumber}`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      safeSheet
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            person.rut,
            person.nombre,
            person.codigo,
            person.centro_costo,
            person.cod_cargo,
            person.cargo,
          ],
        ],
      }),
    }
  );
}

export async function deletePersonFromSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowNumber - 1,
              endIndex: rowNumber,
            },
          },
        },
      ],
    }),
  });
}
