// frontend/src/components/Dashboard/Sidebar.tsx
import { NavLink } from 'react-router-dom';
import { Loader2, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../BrandMark';
import { useAuth } from '../../contexts/authContext';
import { logout } from '../../services/authService';
import { canAccessRoute } from '../../configs/permissions';
import { useSidebarBadges } from '../../hooks/useSidebarBadges';
import { enumLabel } from '../../utils/enumLabel';
import { NAV_ITEMS, SETTINGS_NAV_ITEM, type NavItem } from '../../configs/navigation';

interface SidebarProps {
  /** Called after a link is followed (the phone drawer closes itself with it). */
  onNavigate?: () => void;
}

const linkClass = (isActive: boolean): string =>
  `w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-sm group ${
    isActive
      ? 'bg-blue-600 text-white font-semibold'
      : 'text-ink hover:bg-sidebar-hover'
  }`;

const Sidebar = ({ onNavigate }: SidebarProps) => {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const badges = useSidebarBadges(user?.role);

  const renderItem = (item: NavItem) => {
    const badge = item.badge ? badges[item.badge] : null;
    return (
      <NavLink
        key={item.id}
        to={item.path}
        end={item.id === 'Overview'}
        onClick={onNavigate}
        className={({ isActive }) => linkClass(isActive)}
      >
        {({ isActive }) => (
          <>
            <item.icon
              aria-hidden="true"
              className={`w-5 h-5 transition-colors ${isActive ? 'text-white' : 'text-ink-muted'}`}
            />
            <span className="flex-1 text-start font-medium">{t(`sidebar.tabs.${item.id}`)}</span>
            {badge && (
              <span
                className={`text-xs px-2 py-0.5 rounded-md font-semibold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  // Get initials from user name
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <aside className="w-64 shrink-0 h-full lg:h-screen bg-sidebar text-ink border-e border-line flex flex-col">
      {/* Logo */}
      <div className="p-5">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <h1 className="text-lg font-bold">HospiLink</h1>
            <p className="text-xs text-ink-muted">{t('sidebar.central')}</p>
          </div>
        </div>
      </div>

      {/* Menu */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        <div className="text-xs font-semibold text-ink-muted mb-2 px-3">
          {t('sidebar.clinicalOperations')}
        </div>
        {NAV_ITEMS.filter((item) => canAccessRoute(user?.role, item.path)).map(renderItem)}
      </nav>

      {/* Settings */}
      <div className="px-3 pb-2 space-y-0.5">
        {renderItem(SETTINGS_NAV_ITEM)}
      </div>

      {/* Bottom - Dynamic Profile */}
      <div className="p-4 border-t border-line">
        {loading ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <Loader2 className="w-5 h-5 animate-spin text-ink-muted" />
            <span className="text-sm text-ink-muted">{t('common.loading')}</span>
          </div>
        ) : user ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user.name}</p>
              <p className="text-xs text-ink-muted truncate">{enumLabel(t, 'role', user.role)}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label={t('sidebar.signOut')}
              title={t('sidebar.signOut')}
              className="shrink-0 rounded-lg p-2 text-ink-muted hover:bg-sidebar-hover hover:text-ink"
            >
              <LogOut className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-sm font-bold text-ink-muted shrink-0">
              ?
            </div>
            <div className="flex-1">
              <p className="text-sm text-ink-muted">{t('sidebar.notLoggedIn')}</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;