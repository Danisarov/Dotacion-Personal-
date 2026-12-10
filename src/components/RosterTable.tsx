import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { PersonnelRecord } from '../types/personnel';

interface RosterTableProps {
  records: PersonnelRecord[];
  isLoading: boolean;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onOpenAddModal: () => void;
  onRequestSaveRow: (updated: PersonnelRecord, previous: PersonnelRecord) => void;
  onRequestDeleteRow: (record: PersonnelRecord) => void;
}

export const RosterTable: React.FC<RosterTableProps> = ({
  records,
  isLoading,
  hasActiveFilters,
  onClearFilters,
  onOpenAddModal,
  onRequestSaveRow,
  onRequestDeleteRow,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PersonnelRecord | null>(null);

  useEffect(() => {
    setEditingId(null);
    setDraft(null);
  }, [records.length]);

  const scrollHorizontally = (delta: number) => {
    scrollContainerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const startEdit = (record: PersonnelRecord) => {
    setEditingId(record.id);
    setDraft({ ...record });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  const triggerSave = (original: PersonnelRecord) => {
    if (!draft) return;
    const cleaned: PersonnelRecord = {
      ...draft,
      rut: draft.rut.trim().toUpperCase(),
      nombre: draft.nombre.trim().toUpperCase(),
      codigo: draft.codigo.trim().toUpperCase(),
      centro_costo: draft.centro_costo.trim().toUpperCase(),
      cod_cargo: draft.cod_cargo.trim().toUpperCase(),
      cargo: draft.cargo.trim(),
    };
    setEditingId(null);
    setDraft(null);
    onRequestSaveRow(cleaned, original);
  };

  const handleKeyDown = (e: React.KeyboardEvent, original: PersonnelRecord) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      triggerSave(original);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <span className="text-xs text-slate-500">
          Haz clic en el lápiz para editar una fila o usa la barra horizontal para recorrer todas las columnas.
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollHorizontally(-320)}
            className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Izquierda
          </button>
          <button
            type="button"
            onClick={() => scrollHorizontally(320)}
            className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
          >
            Derecha
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="roster-scroll w-full max-h-[68vh] overflow-x-auto overflow-y-auto bg-white"
      >
        <table className="w-max min-w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
            <tr className="text-xs font-semibold text-slate-700">
              <th className="py-3 px-4 whitespace-nowrap w-12">#</th>
              <th className="py-3 px-4 whitespace-nowrap">RUT</th>
              <th className="py-3 px-4 whitespace-nowrap">Nombre Completo</th>
              <th className="py-3 px-4 whitespace-nowrap">Cód. CC</th>
              <th className="py-3 px-4 whitespace-nowrap">Centro de Costo</th>
              <th className="py-3 px-4 whitespace-nowrap">Cód. Cargo</th>
              <th className="py-3 px-4 whitespace-nowrap">Cargo</th>
              <th className="py-3 px-4 whitespace-nowrap text-center sticky right-0 bg-slate-50 border-l border-slate-200">
                Acciones
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="animate-pulse">
                  <td className="py-3 px-4">
                    <div className="h-4 w-6 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-24 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-56 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-10 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-32 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-12 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-44 rounded bg-slate-100" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-16 mx-auto rounded bg-slate-100" />
                  </td>
                </tr>
              ))
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 px-6 text-center">
                  <div className="max-w-sm mx-auto space-y-3">
                    <p className="text-sm font-semibold text-slate-800">
                      {hasActiveFilters
                        ? 'No hay personas que coincidan con tu búsqueda'
                        : 'La nómina está vacía'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {hasActiveFilters
                        ? 'Prueba limpiando los filtros o busca por otro RUT, centro de costo o cargo.'
                        : 'Agrega la primera persona para comenzar a registrar la dotación en tu archivo.'}
                    </p>
                    <div className="pt-1">
                      {hasActiveFilters ? (
                        <button
                          type="button"
                          onClick={onClearFilters}
                          className="h-9 px-4 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Limpiar filtros
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenAddModal}
                          className="h-9 px-4 rounded-lg bg-[#0B3B5B] text-xs font-semibold text-white hover:bg-[#082c44] inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Agregar primera persona
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              records.map((record, index) => {
                const isEditing = editingId === record.id && draft !== null;

                if (isEditing && draft) {
                  return (
                    <tr
                      key={record.id}
                      className="bg-amber-50/70"
                      onKeyDown={(e) => handleKeyDown(e, record)}
                    >
                      <td className="py-2 px-4 font-mono text-xs text-slate-500 tabular-nums">
                        {index + 1}
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          aria-label="Editar RUT"
                          value={draft.rut}
                          onChange={(e) => setDraft({ ...draft, rut: e.target.value })}
                          className="h-8 w-28 rounded-md border border-amber-400 bg-white px-2 text-xs font-mono text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                          autoFocus
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          aria-label="Editar Nombre"
                          value={draft.nombre}
                          onChange={(e) => setDraft({ ...draft, nombre: e.target.value })}
                          className="h-8 w-64 rounded-md border border-amber-400 bg-white px-2 text-xs text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          aria-label="Editar Código Centro de Costo"
                          value={draft.codigo}
                          onChange={(e) => setDraft({ ...draft, codigo: e.target.value })}
                          className="h-8 w-16 rounded-md border border-amber-400 bg-white px-2 text-xs font-mono text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          aria-label="Editar Centro de Costo"
                          value={draft.centro_costo}
                          onChange={(e) =>
                            setDraft({ ...draft, centro_costo: e.target.value })
                          }
                          className="h-8 w-44 rounded-md border border-amber-400 bg-white px-2 text-xs text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          aria-label="Editar Código Cargo"
                          value={draft.cod_cargo}
                          onChange={(e) => setDraft({ ...draft, cod_cargo: e.target.value })}
                          className="h-8 w-20 rounded-md border border-amber-400 bg-white px-2 text-xs font-mono text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          aria-label="Editar Cargo"
                          value={draft.cargo}
                          onChange={(e) => setDraft({ ...draft, cargo: e.target.value })}
                          className="h-8 w-52 rounded-md border border-amber-400 bg-white px-2 text-xs text-slate-900 focus:border-[#0B3B5B] focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-4 text-center sticky right-0 bg-amber-50/95 border-l border-amber-200 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => triggerSave(record)}
                            title="Guardar cambios"
                            aria-label="Guardar cambios"
                            className="h-7 w-7 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 inline-flex items-center justify-center transition-colors"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            title="Cancelar edición"
                            aria-label="Cancelar edición"
                            className="h-7 w-7 rounded-md border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 inline-flex items-center justify-center transition-colors"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={record.id}
                    className="hover:bg-sky-50/35 transition-colors group"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {index + 1}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {record.rut}
                    </td>
                    <td className="py-2.5 px-4 text-[13px] font-medium text-slate-900 whitespace-nowrap">
                      {record.nombre}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {record.codigo ? (
                        <span className="inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-[#0B3B5B]">
                          {record.codigo}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-[13px] text-slate-700 whitespace-nowrap">
                      {record.centro_costo}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {record.cod_cargo ? (
                        <span className="inline-block rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700">
                          {record.cod_cargo}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-[13px] text-slate-700 whitespace-nowrap">
                      {record.cargo}
                    </td>
                    <td className="py-2.5 px-4 text-center sticky right-0 bg-white group-hover:bg-sky-50/60 border-l border-slate-100 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(record)}
                          title={`Editar a ${record.nombre}`}
                          aria-label={`Editar a ${record.nombre}`}
                          className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:border-[#0B3B5B] hover:text-[#0B3B5B] inline-flex items-center justify-center transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteRow(record)}
                          title={`Eliminar a ${record.nombre}`}
                          aria-label={`Eliminar a ${record.nombre}`}
                          className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 inline-flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
