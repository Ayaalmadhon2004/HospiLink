import type { ReactNode } from 'react';
import { DEPARTMENTS } from '../../constants/hospital';
import type { FieldConfig } from '../Form/types';
import type { UnitInput } from '../../services/dispatchService';
import type { DispatchUnit } from '../../utils/dispatchUnits';

export interface UnitFormValues {
  unitCode: string;
  unitType: string;
  department: string;
  crewIds?: string[];
}

const UNIT_TYPES = ['AMBULANCE', 'PARAMEDIC', 'HELICOPTER', 'FIRE_TRUCK', 'POLICE'];

export const unitFields = (
  unit: DispatchUnit | null,
  picker: ((value: string[], onChange: (ids: string[]) => void) => ReactNode) | null,
): FieldConfig<UnitFormValues>[] => {
  const departments = [...new Set<string>([...DEPARTMENTS, ...(unit?.department ? [unit.department] : [])])];
  const fields: FieldConfig<UnitFormValues>[] = [
    { name: 'unitCode', label: 'forms.unit.code', type: 'text', required: true, colSpan: 2, placeholder: 'forms.unit.codePlaceholder' },
    { name: 'unitType', label: 'forms.unit.type', type: 'select', required: true, options: UNIT_TYPES.map((v) => ({ value: v, label: `dispatch.unitTypes.${v}` })) },
    {
      name: 'department', label: 'forms.unit.department', type: 'select', required: true,
      options: departments.map((d) => ({ value: d, label: (DEPARTMENTS as readonly string[]).includes(d) ? `departments.${d}` : d })),
    },
  ];
  if (!picker) return fields;
  return [...fields, {
    name: 'crewIds', label: 'forms.unit.crew', type: 'custom', colSpan: 2,
    render: ({ value, setValue }) => picker(Array.isArray(value) ? (value as string[]) : [], (ids) => setValue('crewIds', ids)),
  }];
};

export const unitFormValues = (unit: DispatchUnit): UnitFormValues => ({
  unitCode: unit.unitCode,
  unitType: unit.unitType,
  department: unit.department ?? '',
  crewIds: unit.crew.map((member) => member.id),
});

/** The crew is sent only by someone who can pick it, and only when it changed. */
export const unitBody = (values: UnitFormValues, unit: DispatchUnit | null, canPickCrew: boolean): UnitInput => {
  const crewIds = values.crewIds ?? [];
  const before = unit?.crew.map((member) => member.id) ?? [];
  const changed = crewIds.length !== before.length || crewIds.some((id) => !before.includes(id));
  return {
    unitCode: values.unitCode.trim(),
    unitType: values.unitType,
    department: values.department,
    ...(canPickCrew && changed ? { crewIds } : {}),
  };
};
