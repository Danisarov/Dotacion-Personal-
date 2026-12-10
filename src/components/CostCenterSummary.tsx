import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { PersonnelRecord } from '../types/personnel';

interface CostCenterSummaryProps {
  records: PersonnelRecord[];
  onSelectCostCenter: (cc: string) => void;
}

export const CostCenterSummary: React.FC<CostCenterSummaryProps> = ({
  records,
  onSelectCostCenter,
}) => {
  const summaries = useMemo(() => {
    const groups = new Map<
      string,
      {
        centro_costo: string;
        codigo: string;
        count: number;
        roles: Map<string, number>;
      }
    >();

    records.forEach((r) => {
      const key = r.centro_costo || 'SIN CENTRO DE COSTO';
      if (!groups.has(key)) {
        groups.set(key, {
          centro_costo: key,
          codigo: r.codigo || '—',
          count: 0,
          roles: new Map(),
        });
      }
      const group = groups.get(key)!;
      if (group.codigo === '—' && r.codigo) {
        group.codigo = r.codigo;
      }
      group.count += 1;
      const cargo = r.cargo || 'Sin cargo';
      group.roles.set(cargo, (group.roles.get(cargo) || 0) + 1);
    });

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        topRoles: Array.from(g.roles.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3),
      }))
      .sort((a, b) => b.count - a.count);
  }, [records]);

  if (summaries.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <p className="text-sm text-slate-500">
          No hay registros para agrupar por Centro de Costo.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between bg-slate-50/60">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Distribución por Centro de Costo y Nave
          </h2>
          <p className="text-xs text-slate-500">
            Haz clic en cualquier centro de costo para filtrar su personal en la nómina general.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          {summaries.length} unidades activas
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="py-3 px-5 whitespace-nowrap">Cód. CC</th>
              <th className="py-3 px-5 whitespace-nowrap">Centro de Costo / Nave</th>
              <th className="py-3 px-5 whitespace-nowrap text-right">Dotación</th>
              <th className="py-3 px-5 whitespace-nowrap">Principales Cargos</th>
              <th className="py-3 px-5 whitespace-nowrap text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {summaries.map((item) => (
              <tr
                key={item.centro_costo}
                onClick={() => onSelectCostCenter(item.centro_costo)}
                className="cursor-pointer hover:bg-sky-50/40 transition-colors"
              >
                <td className="py-3 px-5 font-mono text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                  {item.codigo}
                </td>
                <td className="py-3 px-5 font-semibold text-slate-900 whitespace-nowrap">
                  {item.centro_costo}
                </td>
                <td className="py-3 px-5 text-right font-mono font-bold text-[#0B3B5B] tabular-nums whitespace-nowrap">
                  {item.count}
                </td>
                <td className="py-3 px-5 text-xs text-slate-600">
                  {item.topRoles
                    .map(([cargo, count]) => `${cargo} (${count})`)
                    .join(' · ')}
                </td>
                <td className="py-3 px-5 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B5B] hover:underline">
                    Ver personal
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
