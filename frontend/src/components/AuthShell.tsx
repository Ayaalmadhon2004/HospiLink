import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from './BrandMark';
import { LanguageSwitcher } from './LanguageSwitcher';

/** Frame of the signed-out screens: brand panel beside the form (stacked into one column on small screens). */
export const AuthShell = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-white grid lg:grid-cols-[2fr_3fr]">
      <div className="hidden lg:flex flex-col justify-between bg-hospital-navy text-white p-12">
        <div className="flex items-center gap-3 text-xl font-bold">
          <span className="rounded-lg ring-1 ring-white/40">
            <BrandMark />
          </span>
          HospiLink
        </div>
        <p className="text-3xl font-semibold leading-snug max-w-md">{t('auth.tagline')}</p>
        <span />
      </div>
      <div className="relative flex items-center justify-center p-6 pt-16">
        <LanguageSwitcher className="absolute top-4 end-4 text-gray-700 hover:bg-gray-100" />
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
};
