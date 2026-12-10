import React, { useState } from 'react';
import { X, Link2, FileSpreadsheet, Loader2, Check, AlertCircle } from 'lucide-react';
import { SheetTab } from '../types/personnel';
import {
  extractSpreadsheetId,
  getSpreadsheetMetadata,
} from '../services/sheetsApi';

interface SheetConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToken: string | null;
  onConnectExisting: (params: {
    spreadsheetId: string;
    spreadsheetTitle: string;
    spreadsheetUrl: string;
    sheetId: number;
    sheetTitle: string;
  }) => Promise<void>;
  onCreateNewSheet: (title: string) => Promise<void>;
  onRequestSignIn: () => Promise<string | null>;
}

export const SheetConnectionModal: React.FC<SheetConnectionModalProps> = ({
  isOpen,
  onClose,
  accessToken,
  onConnectExisting,
  onCreateNewSheet,
  onRequestSignIn,
}) => {
  const [mode, setMode] = useState<'existing' | 'create'>('existing');
  const [urlInput, setUrlInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('Dotación Personal Flota');
  const [isLoadingTabs, setIsLoadingTabs] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fetchedMeta, setFetchedMeta] = useState<{
    spreadsheetId: string;
    spreadsheetTitle: string;
    spreadsheetUrl: string;
    tabs: SheetTab[];
  } | null>(null);
  const [selectedTabId, setSelectedTabId] = useState<number | null>(null);

  if (!isOpen) return null;

  const ensureToken = async (): Promise<string | null> => {
    if (accessToken) return accessToken;
    return await onRequestSignIn();
  };

  const handleInspectSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFetchedMeta(null);

    const spreadsheetId = extractSpreadsheetId(urlInput);
    if (!spreadsheetId) {
      setError('Pega el enlace completo de Google Sheets o el ID del documento.');
      return;
    }

    setIsLoadingTabs(true);
    try {
      const token = await ensureToken();
      if (!token) {
        setError('Debes iniciar sesión con Google para leer tu hoja de cálculo.');
        return;
      }

      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      if (!meta.tabs || meta.tabs.length === 0) {
        setError('No se encontraron pestañas en esta hoja de cálculo.');
        return;
      }

      setFetchedMeta(meta);
      setSelectedTabId(meta.tabs[0].sheetId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo acceder a esa hoja de cálculo. Verifica los permisos.'
      );
    } finally {
      setIsLoadingTabs(false);
    }
  };

  const handleConfirmExisting = async () => {
    if (!fetchedMeta || selectedTabId === null) return;
    const tab = fetchedMeta.tabs.find((t) => t.sheetId === selectedTabId);
    if (!tab) return;

    setIsConnecting(true);
    setError(null);
    try {
      await onConnectExisting({
        spreadsheetId: fetchedMeta.spreadsheetId,
        spreadsheetTitle: fetchedMeta.spreadsheetTitle,
        spreadsheetUrl: fetchedMeta.spreadsheetUrl,
        sheetId: tab.sheetId,
        sheetTitle: tab.title,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar la pestaña seleccionada.'
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanTitle = newSheetTitle.trim() || 'Dotación Personal Flota';

    setIsConnecting(true);
    try {
      const token = await ensureToken();
      if (!token) {
        setError('Debes iniciar sesión con Google para crear la hoja de cálculo.');
        return;
      }
      await onCreateNewSheet(cleanTitle);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo crear la hoja de cálculo en Google Sheets.'
      );
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-sheet-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="connect-sheet-title" className="text-base font-bold text-slate-900">
              Vincular Hoja de Google Sheets
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Todos los registros nuevos y ediciones se guardarán permanentemente en este archivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 w-full">
            <button
              type="button"
              onClick={() => {
                setMode('existing');
                setError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'existing'
                  ? 'bg-white text-[#0B3B5B] shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Conectar hoja existente
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'create'
                  ? 'bg-white text-[#0B3B5B] shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Crear nueva hoja con los 178 datos
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'existing' ? (
            <>
              <form onSubmit={handleInspectSheet} className="space-y-3">
                <div>
                  <label
                    htmlFor="sheet-url-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Enlace o ID de tu Google Sheet
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="sheet-url-input"
                      type="text"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="flex-1 h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
                    />
                    <button
                      type="submit"
                      disabled={isLoadingTabs}
                      className="h-10 px-4 rounded-lg bg-[#0B3B5B] text-xs font-semibold text-white hover:bg-[#082c44] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {isLoadingTabs ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Link2 className="h-4 w-4" />
                      )}
                      Buscar hoja
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Tu archivo debe tener las columnas: RUT, NOMBRE, COD_CC, CENTRO_COSTO, COD_CARGO, CARGO.
                  </p>
                </div>
              </form>

              {fetchedMeta && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div>
                    <div className="text-xs text-slate-500">Archivo encontrado</div>
                    <div className="text-sm font-bold text-slate-900">
                      {fetchedMeta.spreadsheetTitle}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="sheet-tab-select"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Selecciona la pestaña de datos
                    </label>
                    <select
                      id="sheet-tab-select"
                      value={selectedTabId ?? ''}
                      onChange={(e) => setSelectedTabId(Number(e.target.value))}
                      className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                    >
                      {fetchedMeta.tabs.map((tab) => (
                        <option key={tab.sheetId} value={tab.sheetId}>
                          {tab.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmExisting}
                      disabled={isConnecting}
                      className="h-10 px-5 rounded-lg bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors inline-flex items-center gap-2 disabled:opacity-60"
                    >
                      {isConnecting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Cargando datos...
                        </>
                      ) : (
                        <>
                          <Check className="h-4 w-4" />
                          Cargar y Sincronizar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleCreateNew} className="space-y-4">
              <div>
                <label
                  htmlFor="new-sheet-title"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nombre de la nueva hoja de cálculo
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  required
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Se creará un Google Sheet nuevo en tu cuenta con la pestaña &ldquo;Dotacion&rdquo; y las 178 personas actuales listas para editar y ampliar.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="h-10 px-5 rounded-lg bg-[#0B3B5B] text-sm font-semibold text-white hover:bg-[#082c44] transition-colors inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {isConnecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creando hoja...
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="h-4 w-4" />
                      Crear Hoja en Google Sheets
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
