import { Plus } from 'lucide-react';

/** The HospiLink mark: a ward cross on the brand colour. */
export const BrandMark = () => (
  <span className="w-8 h-8 shrink-0 rounded-lg bg-blue-600 text-white flex items-center justify-center" aria-hidden="true">
    <Plus className="w-5 h-5" strokeWidth={3.5} />
  </span>
);
