import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePortal3D } from '../context/Portal3DContext';
import { TimeAtmospherePill } from '../context/TimeAtmosphereContext';
import { apiRequest } from '../lib/api';
import { dispatchLocalRealtime, subscribeRealtime } from '../lib/realtime';
import { formatDateTimeId, getInitials, getRoleLabel } from '../lib/format';
import {
  BrandMark,
  IconAward,
  IconBell,
  IconBook,
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconHome,
  IconLogout,
  IconMegaphone,
  IconMenu,
  IconTrash,
  IconUser,
  IconUsers,
} from './Icons';
import { Modal } from './Modal';
import { CanvasBackdropOrnaments, SidebarMotif } from './CalmOrnaments';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: ReactNode;
    end?: boolean;
  }>;
}

interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link_url: string;
  is_read: number;
  created_at: string;
}

export function AppShell({ children }: { children: ReactNode }) {
  const {
    user,
    unreadNotifications,
    realtimeStatus,
    liveToast,
    dismissLiveToast,
    setUnreadNotifications,
    logout,
  } = useAuth();
  const { stageState, dashboardArriving, startLogoutWarp } = usePortal3D();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);
  const [notifError, setNotifError] = useState('');
  const drawerRef = useRef<HTMLDialogElement>(null);

  const navGroups: NavGroup[] = [
    {
      label: 'Utama',
      items: [
        { to: '/', label: 'Beranda', icon: <IconHome />, end: true },
        { to: '/kelas', label: 'Kelas', icon: <IconBook /> },
        { to: '/rapor', label: 'Rapor', icon: <IconAward /> },
        { to: '/pengumuman', label: 'Pengumuman', icon: <IconMegaphone /> },
      ],
    },
    ...(user?.role === 'admin'
      ? [
          {
            label: 'Administrasi',
            items: [
              { to: '/admin/pengguna', label: 'Pengguna', icon: <IconUsers /> },
              { to: '/admin/akademik', label: 'Akademik', icon: <IconCalendar /> },
            ],
          },
        ]
      : []),
    {
      label: 'Akun',
      items: [{ to: '/profil', label: 'Profil', icon: <IconUser /> }],
    },
  ];

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    if (drawerOpen && !drawer.open) {
      drawer.showModal();
    } else if (!drawerOpen && drawer.open) {
      drawer.close();
    }
  }, [drawerOpen]);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    const onClose = () => setDrawerOpen(false);
    drawer.addEventListener('close', onClose);
    return () => drawer.removeEventListener('close', onClose);
  }, []);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const data = await apiRequest<{
        notifications: NotificationItem[];
        unreadCount: number;
      }>('/notifications');
      setNotifications(data.notifications);
      setUnreadNotifications(data.unreadCount);
    } finally {
      setNotifLoading(false);
    }
  }, [setUnreadNotifications]);

  function openNotifications() {
    setNotifError('');
    setNotifOpen(true);
    void loadNotifications();
  }

  useEffect(() => {
    if (!notifOpen) return;
    const unsubNew = subscribeRealtime('notification:new', () => {
      void loadNotifications();
    });
    const unsubUpdated = subscribeRealtime('notification:updated', (payload) => {
      const action = payload.action;
      const nid = typeof payload.notificationId === 'number' ? payload.notificationId : null;
      if (action === 'cleared') {
        setNotifications([]);
      } else if (action === 'read-all') {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      } else if (action === 'deleted' && nid !== null) {
        setNotifications((prev) => prev.filter((n) => n.id !== nid));
      } else if (action === 'read' && nid !== null) {
        setNotifications((prev) => prev.map((n) => (n.id === nid ? { ...n, is_read: 1 } : n)));
      }
    });
    return () => {
      unsubNew();
      unsubUpdated();
    };
  }, [notifOpen, loadNotifications]);

  async function handleNotificationClick(item: NotificationItem) {
    if (item.is_read === 0) {
      try {
        const res = await apiRequest<{ unreadCount?: number }>(`/notifications/${item.id}/read`, {
          method: 'PATCH',
        });
        const nextUnread =
          typeof res.unreadCount === 'number'
            ? res.unreadCount
            : Math.max(0, unreadNotifications - 1);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: 1 } : n)),
        );
        setUnreadNotifications(nextUnread);
        dispatchLocalRealtime('notification:updated', {
          action: 'read',
          notificationId: item.id,
          unreadCount: nextUnread,
        });
      } catch {
        // Still navigate even if marking read fails
      }
    }
    setNotifOpen(false);
    navigate(item.link_url || '/');
  }

  async function handleMarkAllRead() {
    setNotifBusy(true);
    setNotifError('');
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadNotifications(0);
      dispatchLocalRealtime('notification:updated', { action: 'read-all', unreadCount: 0 });
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Gagal menandai notifikasi.');
    } finally {
      setNotifBusy(false);
    }
  }

  async function handleLogout() {
    setDrawerOpen(false);
    const warped = startLogoutWarp();
    if (warped) {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }
    await logout();
    navigate('/masuk', { replace: true });
  }

  async function handleClearAllNotifications() {
    setNotifBusy(true);
    setNotifError('');
    try {
      await apiRequest('/notifications', { method: 'DELETE' });
      setNotifications([]);
      setUnreadNotifications(0);
      dispatchLocalRealtime('notification:updated', { action: 'cleared', unreadCount: 0 });
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Gagal membersihkan notifikasi.');
    } finally {
      setNotifBusy(false);
    }
  }

  async function handleDeleteNotification(item: NotificationItem) {
    setNotifBusy(true);
    setNotifError('');
    try {
      const res = await apiRequest<{ unreadCount?: number }>(`/notifications/${item.id}`, {
        method: 'DELETE',
      });
      const nextUnread =
        typeof res.unreadCount === 'number'
          ? res.unreadCount
          : item.is_read === 0
            ? Math.max(0, unreadNotifications - 1)
            : unreadNotifications;
      setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      setUnreadNotifications(nextUnread);
      dispatchLocalRealtime('notification:updated', {
        action: 'deleted',
        notificationId: item.id,
        unreadCount: nextUnread,
      });
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Gagal menghapus notifikasi.');
    } finally {
      setNotifBusy(false);
    }
  }

  function renderNavLinks(isCompact: boolean, onSelect?: () => void) {
    return (
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {navGroups.map((group, groupIdx) => (
          <div
            key={group.label}
            className={groupIdx > 0 ? 'border-t pt-3' : ''}
            style={groupIdx > 0 ? { borderColor: 'var(--border-default)' } : undefined}
          >
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onSelect}
                    title={isCompact ? item.label : undefined}
                    aria-label={isCompact ? item.label : undefined}
                    className={({ isActive }) =>
                      [
                        'group relative flex min-h-[44px] items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors',
                        isCompact ? 'justify-center px-0' : '',
                        isActive
                          ? 'bg-[#eef3f9] font-semibold text-[#1b365d]'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            className="absolute inset-y-2 left-0 w-1 rounded-r"
                            style={{ backgroundColor: 'var(--teal)' }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5">{item.icon}</span>
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh bg-[var(--bg-page)]">
      <div className="print:hidden">
        <CanvasBackdropOrnaments />
      </div>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Navigasi utama"
        className={`relative z-10 hidden print:hidden lg:flex lg:flex-col lg:shrink-0 border-r bg-white transition-[width] duration-150 ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div
          className={`flex h-16 items-center border-b px-4 ${
            collapsed ? 'justify-center px-2' : 'justify-between'
          }`}
          style={{ borderColor: 'var(--border-default)' }}
        >
          <Link to="/" aria-label="Beranda RafiHub" className="min-w-0">
            <BrandMark compact={collapsed} />
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-expanded={true}
              aria-label="Ciutkan bilah navigasi"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <IconChevronLeft size={18} />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-expanded={false}
              aria-label="Perluas bilah navigasi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <IconChevronRight size={18} />
            </button>
          </div>
        )}

        <nav aria-label="Menu aplikasi" className="flex-1 overflow-y-auto">
          {renderNavLinks(collapsed)}
        </nav>

        {!collapsed && <SidebarMotif />}

        <div
          className="border-t p-3"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <button
            type="button"
            onClick={() => {
              void handleLogout();
            }}
            title={collapsed ? 'Keluar' : undefined}
            aria-label={collapsed ? 'Keluar dari RafiHub' : undefined}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-800 ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <IconLogout size={18} />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        className="rf-drawer"
        aria-label="Menu navigasi mobile"
        onClick={(e) => {
          if (e.target === drawerRef.current) {
            setDrawerOpen(false);
          }
        }}
      >
        <div
          className="flex h-16 items-center justify-between border-b px-4"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <BrandMark />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu navigasi"
            autoFocus
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <IconClose size={18} />
          </button>
        </div>
        <nav aria-label="Menu navigasi mobile" className="flex-1 overflow-y-auto">
          {renderNavLinks(false, () => setDrawerOpen(false))}
        </nav>
        <div className="border-t p-3" style={{ borderColor: 'var(--border-default)' }}>
          <button
            type="button"
            onClick={() => {
              void handleLogout();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-red-800 hover:bg-red-50"
          >
            <IconLogout size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </dialog>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b bg-white/95 px-3 print:hidden sm:gap-3 sm:px-6"
          style={{ borderColor: 'var(--border-default)' }}
        >
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <IconMenu size={20} />
            </button>
            <div className="shrink-0 lg:hidden">
              <Link to="/" aria-label="Beranda RafiHub">
                <BrandMark compact />
              </Link>
            </div>
            <div className="flex min-w-0 items-center gap-3">
              <span
                role="status"
                aria-live="polite"
                aria-label={realtimeStatus === 'connected' ? 'Status koneksi: Online' : 'Status koneksi: Offline'}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold sm:px-2"
                style={
                  realtimeStatus === 'connected'
                    ? {
                        backgroundColor: 'var(--teal-tint)',
                        borderColor: 'var(--teal-border)',
                        color: 'var(--teal)',
                      }
                    : {
                        backgroundColor: 'var(--red-bg)',
                        borderColor: 'var(--red-border)',
                        color: 'var(--red-text)',
                      }
                }
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      realtimeStatus === 'connected' ? 'var(--teal)' : 'var(--red-text)',
                  }}
                  aria-hidden="true"
                />
                <span className="hidden min-[350px]:inline">
                  {realtimeStatus === 'connected' ? 'Online' : 'Offline'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <TimeAtmospherePill />
            <button
              type="button"
              onClick={openNotifications}
              aria-label={`Notifikasi (${unreadNotifications} belum dibaca)`}
              className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              <IconBell size={18} />
              {unreadNotifications > 0 && (
                <span
                  className="font-mono-data absolute -right-1 -top-1 flex min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-white"
                  style={{ backgroundColor: 'var(--brand-teal)' }}
                >
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>

            {user && (
              <Link
                to="/profil"
                className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg px-0.5 py-1 hover:bg-slate-100 sm:px-2"
              >
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{
                    backgroundColor:
                      user.role === 'admin'
                        ? '#334155'
                        : user.role === 'teacher'
                          ? 'var(--brand-navy)'
                          : 'var(--brand-teal)',
                  }}
                  aria-hidden="true"
                >
                  {getInitials(user.fullName)}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="max-w-[160px] truncate text-sm font-semibold text-slate-900">
                    {user.fullName}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {getRoleLabel(user.role)}
                  </div>
                </div>
              </Link>
            )}
          </div>
        </header>

        <main
          className={`mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8 ${
            dashboardArriving || stageState === 'docking' ? 'rf-depth-zoom-in' : ''
          }`}
        >
          {liveToast && (
            <div
              role="status"
              aria-live="polite"
              className="mb-5 flex flex-col gap-2 rounded-[10px] border bg-white p-4 shadow-sm print:hidden sm:flex-row sm:items-center sm:justify-between"
              style={{ borderColor: 'var(--teal-border)' }}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold" style={{ color: 'var(--navy)' }}>
                  {liveToast.title}
                </p>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {liveToast.message}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetUrl = liveToast.linkUrl;
                    dismissLiveToast();
                    navigate(targetUrl);
                  }}
                  className="rf-btn rf-btn-primary rf-btn-sm"
                >
                  Lihat
                </button>
                <button
                  type="button"
                  onClick={dismissLiveToast}
                  aria-label="Tutup pemberitahuan"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <IconClose size={16} />
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Notifications Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifikasi"
      >
        <div className="space-y-3">
          {notifications.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {unreadNotifications > 0 && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => void handleMarkAllRead()}
                  className="rf-btn rf-btn-secondary rf-btn-sm"
                >
                  Tandai semua dibaca
                </button>
              )}
              <button
                type="button"
                disabled={notifBusy}
                onClick={() => void handleClearAllNotifications()}
                className="rf-btn rf-btn-danger rf-btn-sm"
              >
                <IconTrash size={14} />
                <span>Bersihkan semua</span>
              </button>
            </div>
          )}

          {notifError && (
            <p role="alert" className="text-xs font-medium" style={{ color: 'var(--red-text)' }}>
              {notifError}
            </p>
          )}

          {notifLoading ? (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              Memuat notifikasi...
            </p>
          ) : notifications.length === 0 ? (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              Belum ada notifikasi.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 overflow-hidden">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={n.is_read === 0 ? '' : 'bg-white'}
                  style={n.is_read === 0 ? { backgroundColor: 'var(--teal-tint)' } : undefined}
                >
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => void handleNotificationClick(n)}
                      className="flex-1 min-w-0 px-4 py-3 text-left transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                        {n.is_read === 0 && (
                          <span
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: 'var(--teal)' }}
                            aria-label="Belum dibaca"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {n.message}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{formatDateTimeId(n.created_at)}</p>
                    </button>
                    <button
                      type="button"
                      disabled={notifBusy}
                      onClick={() => void handleDeleteNotification(n)}
                      aria-label={`Hapus notifikasi ${n.title}`}
                      title="Hapus notifikasi"
                      className="inline-flex min-w-[44px] shrink-0 items-center justify-center border-l border-slate-200 px-3 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[var(--red-text)]"
                    >
                      <IconClose size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
    </div>
  );
}
