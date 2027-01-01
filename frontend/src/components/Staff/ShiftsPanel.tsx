import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDeleteDialog } from '../ConfirmDeleteDialog';
import { useAuthPermissions } from '../../hooks/useAuthPermissions';
import { useCrudModal, useOptimisticDelete } from '../../hooks/useCrud';
import { shiftsKey, useShifts } from '../../hooks/useShifts';
import { deleteShift } from '../../services/staffService';
import type { Shift } from '../../types/staff';
import { formatDateTime } from '../../utils/datetime';
import { enumLabel } from '../../utils/enumLabel';
import { ShiftModal } from './ShiftModal';
import { shiftFormValues } from './shiftForm';
import type { StaffMember } from './staffMember';

interface ShiftsPanelProps {
  staff: readonly StaffMember[];
  department: string;
  today: string;
  timeZone: string;
}

/** The rota of one day. Add / edit are ADMIN and DOCTOR, delete is ADMIN only (mirrors the backend). */
export const ShiftsPanel = ({ staff, department, today, timeZone }: ShiftsPanelProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { can } = useAuthPermissions();
  const canManage = can('shifts:manage');
  const canDelete = can('shifts:delete');
  const [picked, setPicked] = useState('');
  const day = picked || today;
  const { data: shifts = [], isPending, isError } = useShifts(day, department);
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['staff'] }); };

  const { isModalOpen, editingItem, handleAdd, handleEdit, setIsModalOpen } = useCrudModal<Shift>();
  const { confirmDelete, setConfirmDelete, handleDeleteClick, handleConfirmDelete, isDeleting } = useOptimisticDelete<Shift>({
    queryKey: shiftsKey(day, department),
    deleteFn: async (id) => {
      await deleteShift(id);
      refresh();
    },
    getItemId: (s) => s.id,
    itemName: t('staff.rota.itemName'),
  });

  /** "08:00", with the date when it is not the day on screen (a night shift). */
  const when = (iso: string, local: string) =>
    formatDateTime(iso, {
      timeZone, hour: '2-digit', minute: '2-digit',
      ...(local.startsWith(day) ? {} : { day: 'numeric', month: 'short' }),
    });

  return (
    <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 mb-6" aria-labelledby="rota-title">
      <ConfirmDeleteDialog
        isOpen={!!confirmDelete}
        name={confirmDelete?.name ?? ''}
        itemType={t('staff.rota.itemType')}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
      />
      {canManage && isModalOpen && (
        <ShiftModal
          key={editingItem?.id ?? 'new'}
          shift={editingItem}
          staff={staff}
          day={day}
          timeZone={timeZone}
          onClose={() => setIsModalOpen(false)}
          onSaved={refresh}
        />
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 id="rota-title" className="text-lg font-bold text-gray-900">{t('staff.rota.title')}</h2>
          <p className="text-gray-500 text-sm">{t('staff.rota.subtitle', { zone: timeZone })}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm text-gray-500">
            <span className="block mb-1">{t('staff.rota.day')}</span>
            <input type="date" value={day} onChange={(e) => setPicked(e.target.value)} className="px-3 py-2 border rounded-lg bg-white text-gray-700" />
          </label>
          {canManage && (
            <button type="button" onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg transition flex items-center gap-2 text-sm font-medium">
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('staff.rota.add')}
            </button>
          )}
        </div>
      </div>

      {isError ? (
        <p role="alert" className="text-sm text-red-700">{t('staff.rota.loadError')}</p>
      ) : shifts.length === 0 ? (
        <p className="text-sm text-gray-500">{isPending ? t('common.loading') : t('staff.rota.empty')}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shifts.map((shift) => {
            const name = shift.staff?.name ?? '';
            const local = shiftFormValues(shift, timeZone);
            return (
              <li key={shift.id} className="flex items-start gap-3 border border-slate-200 rounded-lg p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-900 truncate">{name}</p>
                  <p className="text-sm text-gray-700">
                    <bdi>{when(shift.startTime, local.start)}</bdi> – <bdi>{when(shift.endTime, local.end)}</bdi>
                  </p>
                  <p className="text-xs text-gray-500">
                    {enumLabel(t, 'shiftType', shift.type)} · {t(`departments.${shift.department}`, { defaultValue: shift.department })}
                  </p>
                  {shift.notes && <p className="text-xs text-gray-500 mt-1 wrap-anywhere">{shift.notes}</p>}
                </div>
                <div className="flex gap-1">
                  {canManage && (
                    <button type="button" onClick={() => handleEdit(shift)} aria-label={t('staff.rota.edit', { name })} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100">
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  {canDelete && (
                    <button type="button" onClick={() => handleDeleteClick(shift.id, t('staff.rota.deleteName', { name }))} aria-label={t('staff.rota.delete', { name })} className="p-2 rounded-lg text-red-600 hover:bg-red-50">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
