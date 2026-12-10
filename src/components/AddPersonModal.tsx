import React, { useMemo, useState } from 'react';
import { X, UserPlus, Loader2 } from 'lucide-react';
import { PersonnelRecord } from '../types/personnel';

interface AddPersonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (person: Omit<PersonnelRecord, 'id'>) => Promise<void>;
  existingRecords: PersonnelRecord[];
  isConnectedToSheets: boolean;
}

export const AddPersonModal: React.FC<AddPersonModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  existingRecords,
  isConnectedToSheets,
}) => {
  const [rut, setRut] = useState('');
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [centroCosto, setCentroCosto] = useState('');
  const [codCargo, setCodCargo] = useState('');
  const [cargo, setCargo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const costCenterLookup = useMemo(() => {
    const map = new Map<string, string>();
    existingRecords.forEach((r) => {
      if (r.centro_costo && !map.has(r.centro_costo)) {
        map.set(r.centro_costo, r.codigo || '');
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [existingRecords]);

  const cargoLookup = useMemo(() => {
    const map = new Map<string, string>();
    existingRecords.forEach((r) => {
      if (r.cargo && !map.has(r.cargo)) {
        map.set(r.cargo, r.cod_cargo || '');
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [existingRecords]);

  if (!isOpen) return null;

  const handleCentroCostoChange = (val: string) => {
    const upper = val.toUpperCase();
    setCentroCosto(upper);
    const match = costCenterLookup.find(([name]) => name.toUpperCase() === upper);
    if (match && match[1]) {
      setCodigo(match[1]);
    }
  };

  const handleCargoChange = (val: string) => {
    setCargo(val);
    const match = cargoLookup.find(([name]) => name.toLowerCase() === val.toLowerCase());
    if (match && match[1]) {
      setCodCargo(match[1]);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanRut = rut.trim().toUpperCase();
    const cleanNombre = nombre.trim().toUpperCase();
    const cleanCC = centroCosto.trim().toUpperCase();
    const cleanCargo = cargo.trim();

    if (!cleanRut || !cleanNombre || !cleanCC || !cleanCargo) {
      setError('Completa los campos obligatorios: RUT, Nombre, Centro de Costo y Cargo.');
      return;
    }

    const duplicate = existingRecords.some(
      (r) => r.rut.trim().toUpperCase() === cleanRut
    );
    if (duplicate) {
      setError(`Ya existe una persona registrada con el RUT ${cleanRut}.`);
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit({
        rut: cleanRut,
        nombre: cleanNombre,
        codigo: codigo.trim().toUpperCase(),
        centro_costo: cleanCC,
        cod_cargo: codCargo.trim().toUpperCase(),
        cargo: cleanCargo,
      });
      setRut('');
      setNombre('');
      setCodigo('');
      setCentroCosto('');
      setCodCargo('');
      setCargo('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la persona. Intenta nuevamente.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-person-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="add-person-title" className="text-base font-bold text-slate-900">
              Registrar Nueva Persona
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isConnectedToSheets
                ? 'Se guardará automáticamente como una nueva fila en Google Sheets.'
                : 'Se agregará a la vista actual. Conecta Google Sheets para guardarlo en tu archivo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="new-rut" className="block text-xs font-semibold text-slate-700 mb-1.5">
                RUT *
              </label>
              <input
                id="new-rut"
                type="text"
                required
                placeholder="15088006-8"
                value={rut}
                onChange={(e) => setRut(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="new-nombre" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nombre Completo *
              </label>
              <input
                id="new-nombre"
                type="text"
                required
                placeholder="APELLIDO PATERNO MATERNO NOMBRES"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="new-cod-cc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Cód. CC
              </label>
              <input
                id="new-cod-cc"
                type="text"
                placeholder="10"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="new-cc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Centro de Costo / Nave *
              </label>
              <input
                id="new-cc"
                type="text"
                required
                list="cc-suggestions"
                placeholder="Ej: VICHUQUEN II"
                value={centroCosto}
                onChange={(e) => handleCentroCostoChange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
              />
              <datalist id="cc-suggestions">
                {costCenterLookup.map(([name]) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="new-cod-cargo" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Cód. Cargo
              </label>
              <input
                id="new-cod-cargo"
                type="text"
                placeholder="G8B"
                value={codCargo}
                onChange={(e) => setCodCargo(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="new-cargo" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Cargo *
              </label>
              <input
                id="new-cargo"
                type="text"
                required
                list="cargo-suggestions"
                placeholder="Ej: Tripulante Gral. De Cubierta"
                value={cargo}
                onChange={(e) => handleCargoChange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3B5B] focus:outline-none focus:ring-2 focus:ring-[#0B3B5B]/15"
              />
              <datalist id="cargo-suggestions">
                {cargoLookup.map(([name]) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="h-10 px-5 rounded-lg bg-[#0B3B5B] text-sm font-semibold text-white hover:bg-[#082c44] transition-colors inline-flex items-center gap-2 disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Guardar Persona
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
