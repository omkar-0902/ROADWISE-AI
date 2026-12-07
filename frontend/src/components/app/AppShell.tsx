import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Compass,
  GitCompare,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Route as RouteIcon,
  ScanSearch,
  Search,
  Settings,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ALL_ROLES, getNavForRole, getRoleHomePath, ROLE_META, type NavGroup } from '../../auth/rbac';
import { appConfig } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { Notification, Role } from '../../types/domain';
import { Logo } from '../ui/Logo';

const RAIL_STORAGE_KEY = 'roadwise_ai_rail_collapsed_v1';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  overview: LayoutDashboard,
  inspections: ClipboardList,
  detection: ScanSearch,
  map: MapIcon,
  repairs: Wrench,
  verification: CheckSquare,
  recurrence: GitCompare,
  analytics: BarChart3,
  team: Users,
  roads: RouteIcon,
  settings: Settings,
};

const GROUPS: NavGroup[] = ['WORKSPACE', 'MAINTENANCE', 'INSIGHTS', 'ADMINISTRATION'];

export const AppShell: React.FC = () => {
  const {
    session,
    organisations,
    requestContext,
    switchRole,
    switchOrganisation,
    signOut,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(RAIL_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RAIL_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore
    }
  }, [collapsed]);

  useEffect(() => {
    if (!requestContext) return;
    dataRepository.listNotifications(requestContext).then(setNotifications).catch(() => {});
  }, [requestContext, location.pathname]);

  if (!session) return null;

  const navItems = getNavForRole(session.user.role);
  const mobilePrimary = navItems.filter((item) =>
    item.mobilePrimaryFor?.includes(session.user.role)
  );
  const unreadCount = notifications.filter((n) => !n.read).length;

  const currentNav = navItems.find((item) => location.pathname.startsWith(item.path));
  const pageTitle = currentNav?.label ?? 'Workspace';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/app/inspections?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleSwitchRole = async (role: Role) => {
    const nextSession = await switchRole(role);
    setUserMenuOpen(false);
    navigate(getRoleHomePath(nextSession?.user.role ?? role));
  };

  const handleMarkAllRead = async () => {
    if (!requestContext) return;
    await dataRepository.markAllNotificationsRead(requestContext);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <div className="min-h-screen bg-surface-soft text-on-surface flex">
      <a href="#app-main" className="app-skip-link">
        Skip to main content
      </a>

      {/* Desktop / Tablet Left Rail */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex flex-col shrink-0 bg-surface border-r border-outline sticky top-0 h-screen transition-[width] duration-250 relative ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        {/* Vertical dashed lane-line along inner edge */}
        <div
          aria-hidden="true"
          className="absolute right-[4px] top-[64px] bottom-[16px] w-[1px] pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, #D8DBE3 0 8px, transparent 8px 16px)',
          }}
        />

        {/* Brand + Workspace label */}
        <div className="h-[64px] px-[16px] border-b border-outline flex items-center justify-between gap-[8px]">
          <button
            type="button"
            onClick={() => navigate('/app/overview')}
            className="flex items-center gap-[10px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-tag"
          >
            <Logo variant={collapsed ? 'mark' : 'lockup'} size={28} href="" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand navigation rail' : 'Collapse navigation rail'}
            className="p-[6px] text-on-surface-secondary hover:text-on-surface rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-[16px] h-[16px]" />
            ) : (
              <PanelLeftClose className="w-[16px] h-[16px]" />
            )}
          </button>
        </div>

        {/* Workspace org header */}
        {!collapsed && (
          <div className="px-[16px] py-[12px] border-b border-outline bg-surface-soft/60">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-on-surface-secondary">
              Workspace
            </div>
            <div className="text-[13px] font-medium text-on-surface truncate mt-[2px]">
              {session.organisation.name}
            </div>
          </div>
        )}

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto py-[12px] space-y-[16px]">
          {GROUPS.map((group) => {
            const items = navItems.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="space-y-[2px]">
                {!collapsed && (
                  <div className="px-[16px] pb-[4px] font-mono text-[11px] uppercase tracking-[0.08em] text-on-surface-secondary">
                    {group}
                  </div>
                )}
                {items.map((item) => {
                  const Icon = ICON_MAP[item.id] ?? Compass;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `relative flex items-center gap-[10px] px-[16px] py-[9px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                          isActive
                            ? 'text-primary font-medium bg-primary-tint/60'
                            : 'text-on-surface-secondary hover:text-on-surface hover:bg-surface-soft'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute right-[3px] top-[4px] bottom-[4px] w-[2px] bg-primary"
                            />
                          )}
                          <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Demo data indicator */}
        {session.isDemoMode && (
          <div className="px-[14px] py-[10px] border-t border-outline bg-surface-soft text-[12px] text-on-surface-secondary">
            {collapsed ? (
              <span className="font-mono text-[11px] block text-center" title="Prototype demo data active">
                DEMO
              </span>
            ) : (
              <div className="flex items-center justify-between gap-[6px]">
                <span className="font-mono text-[11px] uppercase tracking-[0.06em]">
                  Demo data active
                </span>
                <span className="w-[7px] h-[7px] rounded-full bg-primary" aria-hidden="true" />
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (64px) */}
        <header className="h-[64px] bg-surface border-b border-outline px-[16px] md:px-[24px] flex items-center justify-between gap-[12px] sticky top-0 z-30">
          <div className="flex items-center gap-[12px] min-w-0">
            <div className="md:hidden">
              <Logo variant="mark" size={26} href="/app/overview" onClick={(e) => { e.preventDefault(); navigate('/app/overview'); }} />
            </div>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-[6px] font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
                <span>{session.organisation.name}</span>
                <span>/</span>
                <span>{ROLE_META[session.user.role].label}</span>
              </div>
              <div className="text-[15px] font-medium text-on-surface truncate">
                {pageTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-[10px]">
            {/* Search */}
            <form onSubmit={handleSearchSubmit} className="hidden lg:block relative">
              <Search
                className="w-[15px] h-[15px] text-on-surface-secondary absolute left-[10px] top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, road, notes..."
                aria-label="Search inspections"
                className="w-[220px] pl-[32px] pr-[10px] py-[6px] text-[13px] bg-surface-soft border border-outline rounded focus:outline-none focus:border-primary"
              />
            </form>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setUserMenuOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative p-[8px] border border-outline rounded hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Bell className="w-[16px] h-[16px] text-on-surface" />
                {unreadCount > 0 && (
                  <span className="absolute -top-[4px] -right-[4px] min-w-[16px] h-[16px] px-[4px] rounded-full bg-primary text-on-primary font-mono text-[10px] flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="absolute right-0 mt-[8px] w-[320px] sm:w-[360px] bg-surface border border-outline rounded z-50"
                >
                  <div className="px-[14px] py-[10px] border-b border-outline flex items-center justify-between">
                    <span className="font-mono text-[12px] uppercase tracking-[0.06em] text-on-surface">
                      Inbox
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[12px] text-primary hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-[320px] overflow-y-auto divide-y divide-outline">
                    {notifications.length === 0 ? (
                      <p className="p-[16px] text-[13px] text-on-surface-secondary">
                        No notifications for your role.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            if (requestContext) {
                              await dataRepository.markNotificationRead(requestContext, n.id);
                            }
                            setNotifOpen(false);
                            navigate(n.entityUrl);
                          }}
                          className={`w-full text-left px-[14px] py-[10px] hover:bg-surface-soft transition-colors ${
                            !n.read ? 'bg-primary-tint/35' : ''
                          }`}
                        >
                          <div className="text-[13px] font-medium text-on-surface">{n.title}</div>
                          <div className="text-[12px] text-on-surface-secondary mt-[2px]">
                            {n.body}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User & Demo Role Switcher Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-expanded={userMenuOpen}
                className="flex items-center gap-[8px] pl-[8px] pr-[10px] py-[5px] border border-outline rounded hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="w-[26px] h-[26px] rounded-tag bg-primary-tint text-primary font-mono text-[11px] font-medium flex items-center justify-center">
                  {session.user.avatarInitials}
                </span>
                <div className="hidden sm:block text-left">
                  <div className="text-[13px] font-medium text-on-surface leading-tight">
                    {session.user.name}
                  </div>
                  <div className="font-mono text-[11px] text-primary leading-tight">
                    {ROLE_META[session.user.role].label}
                  </div>
                </div>
                <ChevronDown className="w-[14px] h-[14px] text-on-surface-secondary" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-[8px] w-[280px] bg-surface border border-outline rounded z-50 divide-y divide-outline"
                >
                  <div className="px-[14px] py-[10px]">
                    <div className="text-[13px] font-medium text-on-surface">
                      {session.user.name}
                    </div>
                    <div className="text-[12px] text-on-surface-secondary">{session.user.email}</div>
                    {session.isDemoMode && (
                      <span className="inline-block mt-[6px] px-[6px] py-[2px] rounded-tag bg-primary-tint text-primary font-mono text-[11px] uppercase">
                        Prototype demo access
                      </span>
                    )}
                  </div>

                  {appConfig.demoMode && (
                    <div className="px-[14px] py-[10px] space-y-[8px]">
                      <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary">
                        Demo Role Switcher (4 Roles)
                      </div>
                      <div className="grid grid-cols-2 gap-[6px]">
                        {ALL_ROLES.map((role) => {
                          const active = session.user.role === role;
                          return (
                            <button
                              key={role}
                              type="button"
                              onClick={() => handleSwitchRole(role)}
                              className={`text-left px-[8px] py-[6px] rounded border text-[12px] transition-colors ${
                                active
                                  ? 'border-primary bg-primary-tint text-primary font-medium'
                                  : 'border-outline hover:bg-surface-soft text-on-surface'
                              }`}
                            >
                              {ROLE_META[role].shortLabel}
                            </button>
                          );
                        })}
                      </div>

                      <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-on-surface-secondary pt-[6px]">
                        Switch Organisation
                      </div>
                      <div className="grid grid-cols-1 gap-[4px]">
                        {organisations.map((org) => {
                          const active = org.id === session.organisation.id;
                          return (
                            <button
                              key={org.id}
                              type="button"
                              onClick={async () => {
                                const nextSession = await switchOrganisation(org.id);
                                setUserMenuOpen(false);
                                if (nextSession) {
                                  navigate(getRoleHomePath(nextSession.user.role));
                                }
                              }}
                              className={`flex items-center gap-[6px] text-left px-[10px] py-[6px] rounded border text-[12px] ${
                                active
                                  ? 'border-primary bg-primary-tint text-primary font-medium'
                                  : 'border-outline hover:bg-surface-soft text-on-surface'
                              }`}
                            >
                              <Building2 className="w-[13px] h-[13px] shrink-0" />
                              <span className="truncate">{org.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="p-[6px]">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        signOut();
                        navigate('/sign-in');
                      }}
                      className="w-full flex items-center gap-[8px] px-[10px] py-[8px] rounded text-[13px] text-[#B42318] hover:bg-[#FEF3F2]"
                    >
                      <LogOut className="w-[15px] h-[15px]" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main id="app-main" className="flex-1 p-[16px] sm:p-[24px] pb-[84px] md:pb-[28px] max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 h-[60px] bg-surface border-t border-outline z-40 grid grid-cols-5"
      >
        {mobilePrimary.slice(0, 4).map((item) => {
          const Icon = ICON_MAP[item.id] ?? Compass;
          return (
            <NavLink
              key={item.id}
              to={item.path}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-[2px] text-[11px] ${
                  isActive ? 'text-primary font-medium' : 'text-on-surface-secondary'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-[2px] text-[11px] text-on-surface-secondary"
        >
          <Menu className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Sheet */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-asphalt-950/40"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 bg-surface border-t border-outline p-[16px] space-y-[10px] max-h-[75vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-[8px] border-b border-outline">
              <span className="font-mono text-[12px] uppercase text-on-surface-secondary">
                All Destinations
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="p-[6px]"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-[4px]">
              {navItems.map((item) => {
                const Icon = ICON_MAP[item.id] ?? Compass;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-[10px] px-[12px] py-[10px] rounded text-[14px] ${
                        isActive
                          ? 'bg-primary-tint text-primary font-medium'
                          : 'text-on-surface hover:bg-surface-soft'
                      }`
                    }
                  >
                    <Icon className="w-[17px] h-[17px]" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
