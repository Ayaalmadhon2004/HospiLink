import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDeleteDialog } from '../ConfirmDeleteDialog';
import UnitActions from '../Dashboard/UnitActions';
import { useAuthPermissions } from '../../hooks/useAuthPermissions';
import { useCrudModal, useOptimisticDelete } from '../../hooks/useCrud';
import { deleteUnit, getFleet } from '../../services/dispatchService';
import type { DispatchUnit } from '../../utils/dispatchUnits';
import { enumLabel } from '../../utils/enumLabel';
import { UnitModal } from './UnitModal';

const FLEET_KEY = ['dispatch-units', 'all'];
const POLL_INTERVAL_MS = 10_000;
const COORDINATE_DECIMALS = 5;

const position = (unit: DispatchUnit): string | null =>
  typeof unit.lat === 'number' && typeof unit.lng === 'number'
    ? `${unit.lat.toFixed(COORDINATE_DECIMALS)}, ${unit.lng.toFixed(COORDINATE_DECIMALS)}`
    : null;

/** Every unit of the hospital, off duty too. Add / edit: ADMIN and DISPATCHER; delete: ADMIN (mirrors the backend). */
export const FleetPanel = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { can } = useAuthPermissions();
  const canDelete = can('dispatch:delete-unit');

  const { data: units = [], isError, isPending } = useQuery({ queryKey: FLEET_KEY, queryFn: getFleet, refetchInterval: POLL_INTERVAL_MS });
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['dispatch-units'] }); };
  const { isModalOpen, editingItem, handleAdd, handleEdit, setIsModalOpen } = useCrudModal<DispatchUnit>();
  const { confirmDelete, setConfirmDelete, handleDeleteClick, handleConfirmDelete, isDeleting } = useOptimisticDelete<DispatchUnit>({
    queryKey: FLEET_KEY,
    deleteFn: async (id) => {
      await deleteUnit(id);
      refresh();
    },
    getItemId: (u) => u.id,
    itemName: t('dispatch.fleet.itemName'),
  });

  if (!can('dispatch:operate')) return null;

  return (
    <section className="bg-white rounded-xl shadow-sm p-6 mt-6" aria-labelledby="fleet-title">
      <ConfirmDeleteDialog
        isOpen={!!confirmDelete}
        name={confirmDelete?.name ?? ''}
        itemType={t('dispatch.fleet.itemType')}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
      />
      {isModalOpen && (
        <UnitModal
          key={editingItem?.id ?? 'new'}
          unit={editingItem}
          units={units}
          canPickCrew={can('staff:manage')}
          onClose={() => setIsModalOpen(false)}
          onSaved={refresh}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 id="fleet-title" className="text-lg font-semibold text-gray-800">{t('dispatch.fleet.title')}</h2>
          <p className="text-sm text-gray-500">{t('dispatch.fleet.subtitle')}</p>
        </div>
        <button type="button" onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg transition flex items-center gap-2 text-sm font-medium">
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('dispatch.fleet.add')}
        </button>
      </div>

      {isError ? (
        <p role="alert" className="text-sm text-red-700">{t('dispatch.fleet.loadError')}</p>
      ) : units.length === 0 ? (
        <p className="text-sm text-gray-500">{isPending ? t('common.loading') : t('dispatch.fleet.empty')}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {units.map((unit) => {
            const coordinates = position(unit);
            const onCall = !!unit.currentCall;
            return (
              <li key={unit.id} className="flex items-start gap-2 border border-slate-200 rounded-lg p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-gray-800 truncate">{unit.unitCode}</p>
                  <p className="text-xs text-gray-500">
                    {enumLabel(t, 'unitType', unit.unitType)}
                    {unit.department && ` · ${t(`departments.${unit.department}`, { defaultValue: unit.department })}`}
                  </p>
                  <p className="text-sm text-gray-700 mt-1">{t(`dispatch.status.${unit.status}`, { defaultValue: unit.status })}</p>
                  <p className="text-xs text-gray-500">
                    {coordinates
                      ? <>{t('dispatch.fleet.position')} <bdi dir="ltr">{coordinates}</bdi></>
                      : t('dispatch.fleet.noPosition')}
                  </p>
                  {unit.crew.length > 0 && (
                    <p className="text-xs text-gray-500 wrap-anywhere">{unit.crew.map((m) => m.name).join(t('common.listSeparator'))}</p>
                  )}
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => handleEdit(unit)} aria-label={t('dispatch.fleet.edit', { unit: unit.unitCode })} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100">
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteClick(unit.id, unit.unitCode)}
                      disabled={onCall}
                      title={onCall ? t('dispatch.fleet.onCall') : undefined}
                      aria-label={t('dispatch.fleet.delete', { unit: unit.unitCode })}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  {/* Off-duty units are not in the table above: this is the way to bring one back. */}
                  {unit.status === 'OFF_DUTY' && <UnitActions unit={unit} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
