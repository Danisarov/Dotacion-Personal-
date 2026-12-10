import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Trash2, X } from 'lucide-react';
import { PendingMutation } from '../types/personnel';

interface ConfirmMutationModalProps {
  mutation: PendingMutation | null;
  isConnectedToSheets: boolean;
  isProcessing: boolean;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export const ConfirmMutationModal: React.FC<ConfirmMutationModalProps> = ({
  mutation,
  isConnectedToSheets,
  isProcessing,
  onConfirm,
  onCancel,
}) => {
  if (!mutation) return null;

  const isDelete = mutation.type === 'delete';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-mutation-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            {isDelete ? (
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-[#0B3B5B] shrink-0" />
            )}
            <h2 id="confirm-mutation-title" className="text-base font-bold text-slate-900">
              {isDelete
                ? 'Confirmar eliminación de registro'
                : 'Confirmar actualización de registro'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cancelar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {mutation.type === 'delete' && (
            <>
              <p className="text-sm text-slate-700">
                {isConnectedToSheets
                  ? 'Esta acción eliminará permanentemente la fila de tu hoja de cálculo de Google Sheets:'
                  : 'Esta acción eliminará el siguiente registro de la vista actual:'}
              </p>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
                <div className="font-bold text-slate-900">{mutation.record.nombre}</div>
                <div className="font-mono text-slate-600">RUT: {mutation.record.rut}</div>
                <div className="text-slate-600">
                  {mutation.record.centro_costo} · {mutation.record.cargo}
                </div>
              </div>
            </>
          )}

          {mutation.type === 'update' && (
            <>
              <p className="text-sm text-slate-700">
                {isConnectedToSheets
                  ? 'Se sobrescribirá esta fila directamente en tu hoja de cálculo de Google Sheets:'
                  : 'Se actualizarán los datos de este registro:'}
              </p>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-slate-900">{mutation.record.nombre}</div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-slate-600">
                  <div>
                    <span className="text-slate-400">RUT:</span>{' '}
                    <span className="font-mono text-slate-800">{mutation.record.rut}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Cód. CC:</span>{' '}
                    <span className="font-mono text-slate-800">{mutation.record.codigo || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Centro:</span>{' '}
                    <span className="text-slate-800">{mutation.record.centro_costo}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Cargo:</span>{' '}
                    <span className="text-slate-800">{mutation.record.cargo}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isProcessing}
              className={`h-10 px-5 rounded-lg text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors disabled:opacity-60 ${
                isDelete
                  ? 'bg-rose-700 hover:bg-rose-800'
                  : 'bg-[#0B3B5B] hover:bg-[#082c44]'
              }`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Procesando...
                </>
              ) : isDelete ? (
                <>
                  <Trash2 className="h-4 w-4" />
                  Eliminar
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmar cambios
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
