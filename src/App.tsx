import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { INITIAL_PERSONNEL } from './data/initialPersonnel';
import { ConnectedSheet, PendingMutation, PersonnelRecord } from './types/personnel';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  appendPersonToSheet,
  createRosterSpreadsheet,
  deletePersonFromSheet,
  initializeSheetHeadersIfNeeded,
  readSheetPersonnel,
  SheetsApiError,
  updatePersonInSheet,
} from './services/sheetsApi';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { AddPersonModal } from './components/AddPersonModal';
import { SheetConnectionModal } from './components/SheetConnectionModal';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { CostCenterSummary } from './components/CostCenterSummary';
import { RosterTable } from './components/RosterTable';

const CONNECTED_SHEET_META_KEY = 'dotacion_connected_sheet_meta_v1';

export default function App() {
  const [records, setRecords] = useState<PersonnelRecord[]>(INITIAL_PERSONNEL);
  const [activeTab, setActiveTab] = useState<'roster' | 'summary'>('roster');

  // Auth & Google Sheets state
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [connectedSheet, setConnectedSheet] = useState<ConnectedSheet | null>(() => {
    try {
      const saved = localStorage.getItem(CONNECTED_SHEET_META_KEY);
      return saved ? (JSON.parse(saved) as ConnectedSheet) : null;
    } catch {
      return null;
    }
  });
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [ccFilter, setCcFilter] = useState('');
  const [cargoFilter, setCargoFilter] = useState('');

  // Modals & notifications
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const showFeedback = useCallback(
    (type: 'success' | 'error' | 'info', text: string) => {
      setFeedback({ type, text });
    },
    []
  );

  // Save only non-sensitive sheet metadata (spreadsheetId, sheetTitle) in localStorage
  useEffect(() => {
    try {
      if (connectedSheet) {
        localStorage.setItem(CONNECTED_SHEET_META_KEY, JSON.stringify(connectedSheet));
      } else {
        localStorage.removeItem(CONNECTED_SHEET_META_KEY);
      }
    } catch {
      // ignore storage errors in restricted iframes
    }
  }, [connectedSheet]);

  const loadFromConnectedSheet = useCallback(
    async (token: string, sheet: ConnectedSheet) => {
      setIsLoadingSheet(true);
      try {
        const result = await readSheetPersonnel(
          token,
          sheet.spreadsheetId,
          sheet.sheetTitle
        );
        setRecords(result.records);
        setConnectedSheet((prev) =>
          prev ? { ...prev, hasHeaderRow: result.hasHeaderRow } : sheet
        );
        showFeedback(
          'success',
          `Sincronizado con "${sheet.spreadsheetTitle}" (${result.records.length} registros).`
        );
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          clearAccessToken();
          setAccessToken(null);
          showFeedback(
            'error',
            'Tu sesión de Google expiró. Haz clic en "Conectar con Google" para volver a sincronizar.'
          );
        } else {
          showFeedback(
            'error',
            err instanceof Error
              ? err.message
              : 'No se pudo leer la hoja de Google Sheets.'
          );
        }
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [showFeedback]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (authUser, token) => {
        setUser(authUser);
        setAccessToken(token);
      },
      (authUser) => {
        setUser(authUser);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleSignIn = async (): Promise<string | null> => {
    setIsSigningIn(true);
    setFeedback(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        if (connectedSheet) {
          await loadFromConnectedSheet(result.accessToken, connectedSheet);
        } else {
          setIsConnectModalOpen(true);
        }
        return result.accessToken;
      }
      return null;
    } catch (err) {
      showFeedback(
        'error',
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con Google. Verifica que las ventanas emergentes estén permitidas.'
      );
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    showFeedback('info', 'Sesión de Google cerrada.');
  };

  const handleConnectExistingSheet = async (params: {
    spreadsheetId: string;
    spreadsheetTitle: string;
    spreadsheetUrl: string;
    sheetId: number;
    sheetTitle: string;
  }) => {
    const token = accessToken || getAccessToken();
    if (!token) {
      throw new Error('Sesión no iniciada. Conecta tu cuenta de Google primero.');
    }

    const result = await readSheetPersonnel(
      token,
      params.spreadsheetId,
      params.sheetTitle
    );

    const newConnection: ConnectedSheet = {
      ...params,
      hasHeaderRow: result.hasHeaderRow,
    };

    setConnectedSheet(newConnection);
    setRecords(result.records);
    showFeedback(
      'success',
      `Hoja "${params.spreadsheetTitle}" conectada (${result.records.length} registros cargados).`
    );
  };

  const handleCreateNewSheet = async (title: string) => {
    const token = accessToken || getAccessToken();
    if (!token) {
      throw new Error('Sesión no iniciada. Conecta tu cuenta de Google primero.');
    }

    const created = await createRosterSpreadsheet(token, title, records);
    const newConnection: ConnectedSheet = {
      ...created,
      hasHeaderRow: true,
    };
    setConnectedSheet(newConnection);
    await loadFromConnectedSheet(token, newConnection);
  };

  const handleAddPerson = async (person: Omit<PersonnelRecord, 'id'>) => {
    if (connectedSheet) {
      const token = accessToken || getAccessToken();
      if (!token) {
        throw new Error(
          'Tu sesión de Google no está activa. Haz clic en "Conectar con Google" para guardar en Sheets.'
        );
      }

      if (!connectedSheet.hasHeaderRow && records.length === 0) {
        await initializeSheetHeadersIfNeeded(
          token,
          connectedSheet.spreadsheetId,
          connectedSheet.sheetTitle
        );
      }

      await appendPersonToSheet(
        token,
        connectedSheet.spreadsheetId,
        connectedSheet.sheetTitle,
        person
      );
      await loadFromConnectedSheet(token, connectedSheet);
      showFeedback(
        'success',
        `${person.nombre} fue registrado permanentemente en Google Sheets.`
      );
    } else {
      const nextId =
        records.reduce((max, r) => (r.id > max ? r.id : max), 0) + 1;
      setRecords((prev) => [...prev, { ...person, id: nextId }]);
      showFeedback(
        'info',
        `${person.nombre} agregado a la vista actual. Vincula una hoja de Google Sheets para guardarlo permanentemente.`
      );
    }
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutation) return;
    setIsMutating(true);

    try {
      if (connectedSheet) {
        const token = accessToken || getAccessToken();
        if (!token) {
          showFeedback(
            'error',
            'Tu sesión de Google no está activa. Conecta con Google para guardar cambios en la hoja.'
          );
          setPendingMutation(null);
          return;
        }

        if (pendingMutation.type === 'update') {
          const { record } = pendingMutation;
          const rowNum = record.sheetRow || record.id;
          await updatePersonInSheet(
            token,
            connectedSheet.spreadsheetId,
            connectedSheet.sheetTitle,
            rowNum,
            record
          );
          await loadFromConnectedSheet(token, connectedSheet);
          showFeedback(
            'success',
            `Registro de ${record.nombre} actualizado en Google Sheets.`
          );
        } else if (pendingMutation.type === 'delete') {
          const { record } = pendingMutation;
          const rowNum = record.sheetRow || record.id;
          await deletePersonFromSheet(
            token,
            connectedSheet.spreadsheetId,
            connectedSheet.sheetId,
            rowNum
          );
          await loadFromConnectedSheet(token, connectedSheet);
          showFeedback(
            'success',
            `Registro de ${record.nombre} eliminado de Google Sheets.`
          );
        }
      } else {
        if (pendingMutation.type === 'update') {
          const { record } = pendingMutation;
          setRecords((prev) =>
            prev.map((r) => (r.id === record.id ? record : r))
          );
          showFeedback('info', `Registro de ${record.nombre} actualizado en la vista.`);
        } else if (pendingMutation.type === 'delete') {
          const { record } = pendingMutation;
          setRecords((prev) => prev.filter((r) => r.id !== record.id));
          showFeedback('info', `Registro de ${record.nombre} eliminado de la vista.`);
        }
      }
      setPendingMutation(null);
    } catch (err) {
      showFeedback(
        'error',
        err instanceof Error ? err.message : 'Error al actualizar Google Sheets.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  // Derived filters and metrics
  const costCenters = useMemo(
    () =>
      Array.from(new Set(records.map((r) => r.centro_costo).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'es')
      ),
    [records]
  );

  const cargos = useMemo(
    () =>
      Array.from(new Set(records.map((r) => r.cargo).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'es')
      ),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (ccFilter && r.centro_costo !== ccFilter) return false;
      if (cargoFilter && r.cargo !== cargoFilter) return false;
      if (!q) return true;
      return (
        r.rut.toLowerCase().includes(q) ||
        r.nombre.toLowerCase().includes(q) ||
        r.codigo.toLowerCase().includes(q) ||
        r.centro_costo.toLowerCase().includes(q) ||
        r.cod_cargo.toLowerCase().includes(q) ||
        r.cargo.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, ccFilter, cargoFilter]);

  const hasActiveFilters = Boolean(searchQuery || ccFilter || cargoFilter);

  const clearFilters = () => {
    setSearchQuery('');
    setCcFilter('');
    setCargoFilter('');
  };

  const exportCSV = () => {
    const headers = ['RUT', 'NOMBRE', 'COD_CC', 'CENTRO_COSTO', 'COD_CARGO', 'CARGO'];
    const lines = [headers.join(';')];
    filteredRecords.forEach((r) => {
      const row = [
        r.rut,
        r.nombre,
        r.codigo,
        r.centro_costo,
        r.cod_cargo,
        r.cargo,
      ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`);
      lines.push(row.join(';'));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Dotacion_Personal_Flota.csv';
    a.click();
    URL.revokeObjectURL(url);
    showFeedback('success', 'Archivo CSV descargado.');
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(filteredRecords, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Dotacion_Personal_Flota.json';
    a.click();
    URL.revokeObjectURL(url);
    showFeedback('success', 'Archivo JSON descargado.');
  };

  const isSheetsLive = Boolean(connectedSheet && accessToken);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar: Clean 3-zone layout designed for white Google Sites canvas */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-[#0B3B5B] whitespace-nowrap shrink-0">
            Dotación de Personal
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'roster'
                  ? 'border-[#0B3B5B] text-[#0B3B5B] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Nómina General
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'summary'
                  ? 'border-[#0B3B5B] text-[#0B3B5B] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Resumen por Centro
            </button>
            <button
              type="button"
              onClick={() => setIsConnectModalOpen(true)}
              className="py-5 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Google Sheets
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="h-9 px-4 rounded-lg bg-[#0B3B5B] text-xs font-semibold text-white hover:bg-[#082c44] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              Agregar Persona
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Google Sheets Live Sync Bar */}
        <section
          aria-label="Conexión con Google Sheets"
          className="rounded-xl border border-slate-200 bg-slate-50/60 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <FileSpreadsheet
              className={`h-5 w-5 shrink-0 mt-0.5 sm:mt-0 ${
                isSheetsLive ? 'text-emerald-700' : 'text-[#0B3B5B]'
              }`}
            />
            <div className="min-w-0">
              {isSheetsLive && connectedSheet ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                  <span className="font-semibold text-slate-900">
                    Conectado a: {connectedSheet.spreadsheetTitle}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-600">
                    Pestaña: {connectedSheet.sheetTitle}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-medium text-emerald-700">
                    Guardado permanente activo
                  </span>
                </div>
              ) : connectedSheet && !accessToken ? (
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Hoja vinculada: {connectedSheet.spreadsheetTitle} ({connectedSheet.sheetTitle})
                  </div>
                  <p className="text-xs text-slate-600">
                    Inicia sesión con Google para cargar los últimos datos y guardar cambios permanentemente.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Conecta tu hoja de Google Sheets para guardar los registros permanentemente
                  </div>
                  <p className="text-xs text-slate-600">
                    {user
                      ? 'Sesión iniciada. Vincula un archivo existente o crea una hoja nueva con estos 178 registros.'
                      : 'Al vincular tu hoja de cálculo, cada persona que agregues o edites permanecerá guardada al actualizar la página.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!accessToken ? (
              <GoogleSignInButton
                onClick={handleSignIn}
                disabled={isSigningIn}
                label={
                  isSigningIn
                    ? 'Conectando...'
                    : connectedSheet
                    ? 'Reconectar Google Sheets'
                    : 'Iniciar sesión con Google'
                }
              />
            ) : (
              <>
                {connectedSheet && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        loadFromConnectedSheet(accessToken, connectedSheet)
                      }
                      disabled={isLoadingSheet}
                      className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          isLoadingSheet ? 'animate-spin' : ''
                        }`}
                      />
                      Sincronizar
                    </button>
                    <a
                      href={connectedSheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Abrir Sheet
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(true)}
                  className="h-9 px-3 rounded-lg border border-[#0B3B5B]/30 bg-white text-xs font-semibold text-[#0B3B5B] hover:bg-sky-50 whitespace-nowrap"
                >
                  {connectedSheet ? 'Cambiar hoja' : 'Vincular hoja'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Cerrar sesión de Google"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 hover:bg-slate-100 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Feedback Alert */}
        {feedback && (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-sky-200 bg-sky-50 text-[#0B3B5B]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 rounded hover:bg-black/5"
              aria-label="Cerrar notificación"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Mobile View Switcher */}
        <div className="flex md:hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('roster')}
            className={`flex-1 py-2 rounded-md text-xs font-semibold ${
              activeTab === 'roster'
                ? 'bg-white text-[#0B3B5B] shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Nómina General
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`flex-1 py-2 rounded-md text-xs font-semibold ${
              activeTab === 'summary'
                ? 'bg-white text-[#0B3B5B] shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Resumen por Centro
          </button>
        </div>

        {/* 4-column flat hairline metric strip */}
        <section
          aria-label="Indicadores de dotación"
          className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
        >
          <div className="px-5 py-3.5">
            <div className="text-xs font-medium text-slate-500">Dotación Total</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {records.length}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-xs font-medium text-slate-500">Mostrando en Tabla</div>
            <div className="mt-1 text-2xl font-bold text-[#0B3B5B] font-mono tabular-nums">
              {filteredRecords.length}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-xs font-medium text-slate-500">Centros de Costo</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {costCenters.length}
            </div>
          </div>
          <div className="px-5 py-3.5">
            <div className="text-xs font-medium text-slate-500">Cargos Registrados</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {cargos.length}
            </div>
          </div>
        </section>

        {activeTab === 'roster' ? (
          <>
            {/* Search, Filter, and Export Toolbar */}
            <section
              aria-label="Filtros y exportación"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por RUT, nombre, código o cargo..."
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
                  />
                </div>

                <select
                  aria-label="Filtrar por Centro de Costo"
                  value={ccFilter}
                  onChange={(e) => setCcFilter(e.target.value)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#0B3B5B] focus:outline-none"
                >
                  <option value="">Todos los Centros de Costo</option>
                  {costCenters.map((cc) => (
                    <option key={cc} value={cc}>
                      {cc}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por Cargo"
                  value={cargoFilter}
                  onChange={(e) => setCargoFilter(e.target.value)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#0B3B5B] focus:outline-none"
                >
                  <option value="">Todos los Cargos</option>
                  {cargos.map((cargo) => (
                    <option key={cargo} value={cargo}>
                      {cargo}
                    </option>
                  ))}
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={exportCSV}
                  className="h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar CSV
                </button>
                <button
                  type="button"
                  onClick={exportJSON}
                  className="h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </section>

            <RosterTable
              records={filteredRecords}
              isLoading={isLoadingSheet}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearFilters}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onRequestSaveRow={(updated, previous) =>
                setPendingMutation({
                  type: 'update',
                  record: updated,
                  previousRecord: previous,
                })
              }
              onRequestDeleteRow={(record) =>
                setPendingMutation({
                  type: 'delete',
                  record,
                })
              }
            />
          </>
        ) : (
          <CostCenterSummary
            records={records}
            onSelectCostCenter={(cc) => {
              setCcFilter(cc);
              setActiveTab('roster');
            }}
          />
        )}
      </main>

      <footer className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Gestión de Dotación de Personal · Diseño optimizado para fondo blanco en Google Sites
        </span>
        <span>
          {isSheetsLive
            ? 'Sincronización permanente activa con Google Sheets'
            : 'Vincula tu cuenta de Google para guardar cambios directamente en Sheets'}
        </span>
      </footer>

      {/* Modals */}
      <AddPersonModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddPerson}
        existingRecords={records}
        isConnectedToSheets={isSheetsLive}
      />

      <SheetConnectionModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        accessToken={accessToken}
        onConnectExisting={handleConnectExistingSheet}
        onCreateNewSheet={handleCreateNewSheet}
        onRequestSignIn={handleSignIn}
      />

      <ConfirmMutationModal
        mutation={pendingMutation}
        isConnectedToSheets={isSheetsLive}
        isProcessing={isMutating}
        onConfirm={handleConfirmMutation}
        onCancel={() => setPendingMutation(null)}
      />
    </div>
  );
}
