'use client';

import React, { useState, useEffect, useRef, useCallback, ReactNode, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { api, type Notification, type User } from '@/lib/api';
import {
    NOTIFICATIONS_SYNC_EVENT,
    type NotificationsSyncDetail,
    broadcastNotificationsSync
} from '@/lib/notifications-sync';
import {
    ShieldCheck,
    SignOut,
    Gauge,
    Users,
    FileText,
    Car,
    ChartLineUp,
    ClipboardText,
    Robot,
    List,
    Sliders,
    Bell
} from '@phosphor-icons/react';

interface MenuItem {
    icon: React.ElementType;
    label: string;
    path: string;
}

interface DashboardLayoutProps {
    children: ReactNode;
}

const MIN_WIDTH = 60;
const COLLAPSED_WIDTH = 64;
const DEFAULT_WIDTH = 64;
const MAX_WIDTH = 320;
const NOTIFICATIONS_AUTO_REFRESH_MS = 5000;

const menuItemsByRole: Record<string, MenuItem[]> = {
    ADMIN: [
        { icon: Gauge, label: 'Overview', path: '/admin' },
        { icon: Users, label: 'Users', path: '/admin/users' },
        { icon: Car, label: 'Vehicles', path: '/admin/vehicles' },
        { icon: FileText, label: 'Policies', path: '/admin/policies' },
        { icon: ClipboardText, label: 'Claims', path: '/admin/claims' },
        { icon: Robot, label: 'AI Reports', path: '/admin/ai-reports' },
        { icon: ShieldCheck, label: 'Fraud', path: '/admin/fraud-assessments' },
        { icon: Sliders, label: 'Rating Config', path: '/admin/rating-config' },
        { icon: ChartLineUp, label: 'Analytics', path: '/admin/analytics' },
    ],
    STAFF: [
        { icon: Gauge, label: 'Overview', path: '/admin' },
        { icon: FileText, label: 'Policies', path: '/admin/policies' },
        { icon: ClipboardText, label: 'Claims', path: '/admin/claims' },
        { icon: Robot, label: 'AI Reports', path: '/admin/ai-reports' },
        { icon: ShieldCheck, label: 'Fraud', path: '/admin/fraud-assessments' },
    ],
    CUSTOMER: [
        { icon: Gauge, label: 'Dashboard', path: '/dashboard' },
        { icon: Car, label: 'My Vehicles', path: '/dashboard/vehicles' },
        { icon: FileText, label: 'My Policies', path: '/dashboard/policies' },
        { icon: ClipboardText, label: 'My Claims', path: '/dashboard/claims' },
        { icon: Users, label: 'Profile', path: '/dashboard/profile' },
    ],
};

export default function DashboardLayout({ children }: DashboardLayoutProps) {
    const router = useRouter();
    const pathname = usePathname();

    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
    const [isResizing, setIsResizing] = useState(false);
    const [isHidden, setIsHidden] = useState(false);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [notificationsRefreshing, setNotificationsRefreshing] = useState(false);
    const sidebarRef = useRef<HTMLDivElement>(null);
    const notificationRefreshInFlight = useRef(false);

    // Load saved width from localStorage
    useEffect(() => {
        const savedWidth = localStorage.getItem('sidebarWidth');
        const savedHidden = localStorage.getItem('sidebarHidden');
        if (savedWidth) setSidebarWidth(parseInt(savedWidth));
        if (savedHidden === 'true') setIsHidden(true);
    }, []);

    // Save width to localStorage
    useEffect(() => {
        if (!isResizing) {
            localStorage.setItem('sidebarWidth', sidebarWidth.toString());
            localStorage.setItem('sidebarHidden', isHidden.toString());
        }
    }, [sidebarWidth, isHidden, isResizing]);

    const startResizing = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        setIsResizing(true);
    }, []);

    const stopResizing = useCallback(() => setIsResizing(false), []);

    const resize = useCallback((e: MouseEvent) => {
        if (isResizing && sidebarRef.current) {
            const newWidth = e.clientX;
            if (newWidth < MIN_WIDTH) {
                setIsHidden(true);
                setSidebarWidth(COLLAPSED_WIDTH);
            } else {
                setIsHidden(false);
                setSidebarWidth(Math.min(MAX_WIDTH, Math.max(COLLAPSED_WIDTH, newWidth)));
            }
        }
    }, [isResizing]);

    useEffect(() => {
        window.addEventListener('mousemove', resize);
        window.addEventListener('mouseup', stopResizing);
        return () => {
            window.removeEventListener('mousemove', resize);
            window.removeEventListener('mouseup', stopResizing);
        };
    }, [resize, stopResizing]);

    useEffect(() => {
        async function checkAuth() {
            try {
                const userData = await api.getMe();
                setUser(userData);

                // Role-based route protection
                if (pathname.startsWith('/admin') && userData.role === 'CUSTOMER') {
                    router.replace('/dashboard');
                    return;
                }
                if (pathname.startsWith('/dashboard') && ['ADMIN', 'STAFF'].includes(userData.role)) {
                    router.replace('/admin');
                    return;
                }
            } catch {
                router.replace('/');
            } finally {
                setLoading(false);
            }
        }
        checkAuth();
    }, [pathname, router]);

    const loadNotifications = useCallback(async (options?: { background?: boolean }) => {
        const background = options?.background ?? false;
        if (background && notificationRefreshInFlight.current) {
            return;
        }

        try {
            if (background) {
                notificationRefreshInFlight.current = true;
                setNotificationsRefreshing(true);
            }

            const notificationList = await api.getNotifications();
            setNotifications(notificationList);
            broadcastNotificationsSync({
                notifications: notificationList,
                syncedAt: new Date().toISOString(),
            });
        } catch (error) {
            console.error('Failed to load notifications', error);
        } finally {
            if (background) {
                notificationRefreshInFlight.current = false;
                setNotificationsRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        if (!user) {
            return;
        }

        void loadNotifications();
    }, [loadNotifications, user]);

    useEffect(() => {
        if (!user) {
            return;
        }

        const timer = window.setInterval(() => {
            if (document.visibilityState !== 'visible') {
                return;
            }

            void loadNotifications({ background: true });
        }, NOTIFICATIONS_AUTO_REFRESH_MS);

        return () => {
            window.clearInterval(timer);
        };
    }, [loadNotifications, user]);

    useEffect(() => {
        const handleNotificationsSync = (event: Event) => {
            const detail = (event as CustomEvent<NotificationsSyncDetail>).detail;
            setNotifications(detail.notifications);
        };

        window.addEventListener(NOTIFICATIONS_SYNC_EVENT, handleNotificationsSync as EventListener);
        return () => {
            window.removeEventListener(
                NOTIFICATIONS_SYNC_EVENT,
                handleNotificationsSync as EventListener,
            );
        };
    }, []);

    const handleLogout = async () => {
        await api.logout();
        router.push('/');
    };

    const role = user?.role || 'CUSTOMER';
    const name = user?.name || 'User';
    const email = user?.email || 'user@insurance.com';
    const menuItems = menuItemsByRole[role] || menuItemsByRole.CUSTOMER;
    const isCollapsed = sidebarWidth < 150;
    const showLabels = sidebarWidth >= 150 && !isHidden;
    const unreadNotifications = notifications.filter((notification) => !notification.isRead).length;
    const activeMenuItem = useMemo(
        () => menuItems.find((item) => pathname === item.path) ?? menuItems[0],
        [menuItems, pathname],
    );

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                <div className="text-center space-y-4">
                    <ShieldCheck size={48} className="text-blue-500 animate-pulse mx-auto" />
                    <div className="text-slate-500 font-mono text-sm animate-pulse">VERIFYING CREDENTIALS...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 flex">
            <div className="scanlines" />

            {/* Sidebar */}
            <aside
                ref={sidebarRef}
                className={`workspace-aside h-screen sticky top-0 flex flex-col z-50 transition-all ${isResizing ? 'transition-none' : 'duration-200'} ${isHidden ? 'w-0 overflow-hidden border-0' : ''}`}
                style={{ width: isHidden ? 0 : sidebarWidth }}
            >
                {/* Header */}
                <div className={`border-b border-slate-800/80 px-4 py-4 flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
                    <div className="surface-panel flex h-11 w-11 items-center justify-center p-0">
                        <ShieldCheck size={24} weight="duotone" className="text-cyan-300 flex-shrink-0" />
                    </div>
                    {showLabels && (
                        <div className="overflow-hidden">
                            <h1 className="font-chivo font-bold text-sm uppercase tracking-[0.18em] whitespace-nowrap text-slate-100">Smart Vehicle Insurance</h1>
                            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-[0.18em] mt-1">{role}</p>
                        </div>
                    )}
                </div>

                {/* Navigation */}
                <nav className="flex-1 px-2 py-3 overflow-y-auto overflow-x-hidden">
                    {!isCollapsed && (
                        <div className="workspace-chip mb-3">{role} workspace</div>
                    )}
                    <ul className="space-y-1.5">
                        {menuItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = pathname === item.path;
                            return (
                                <li key={item.path}>
                                    <button
                                        onClick={() => router.push(item.path)}
                                        className={`workspace-nav-button ${isCollapsed ? 'justify-center px-0' : ''} ${isActive ? 'workspace-nav-button-active' : ''}`}
                                        title={isCollapsed ? item.label : undefined}
                                    >
                                        <Icon size={20} weight="duotone" className="flex-shrink-0" />
                                        {showLabels && (
                                            <div className="min-w-0">
                                                <span className="block truncate">{item.label}</span>
                                            </div>
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                {/* Logout */}
                <div className="p-2 border-t border-slate-800/80">
                    <button
                        onClick={handleLogout}
                        className={`workspace-nav-button text-red-400 hover:text-red-300 ${isCollapsed ? 'justify-center px-0' : ''}`}
                        title={isCollapsed ? 'Sign Out' : undefined}
                    >
                        <SignOut size={20} className="flex-shrink-0" />
                        {showLabels && 'Sign Out'}
                    </button>
                </div>

                {/* Resize Handle */}
                <div
                    className="absolute right-0 top-0 h-full w-1 cursor-ew-resize hover:bg-blue-500/50 active:bg-blue-500 transition-colors z-50"
                    onMouseDown={startResizing}
                    style={{ transform: 'translateX(50%)' }}
                />
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto relative z-10">
                {/* Header */}
                <div className="workspace-topbar backdrop-blur-md border-b border-slate-700/70 sticky top-0 z-40">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div className="flex items-center gap-4">
                            {isHidden && (
                                <button
                                    onClick={() => { setIsHidden(false); setSidebarWidth(DEFAULT_WIDTH); }}
                                    className="surface-panel p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
                                    title="Show Sidebar"
                                >
                                    <List size={24} />
                                </button>
                            )}
                            <div>
                                <p className="page-eyebrow mb-1">Workspace</p>
                                <h2 className="font-chivo font-bold text-xl uppercase tracking-[0.12em] text-slate-50">{activeMenuItem?.label || 'Dashboard'}</h2>
                                <p className="text-xs text-slate-400 font-mono mt-1">Welcome back, {name}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="surface-panel hidden min-w-[132px] items-center gap-3 px-3 py-2 md:flex">
                                <div className="relative">
                                    <Bell size={18} weight="duotone" className="text-cyan-300" />
                                    {unreadNotifications > 0 && (
                                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 bg-amber-400" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-slate-500">
                                        Alerts
                                    </p>
                                    <p className="mt-1 text-xs font-mono text-slate-200">
                                        {unreadNotifications} unread
                                        {notificationsRefreshing ? ' • syncing' : ''}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right hidden md:block">
                                <div className="workspace-chip">{role}</div>
                            </div>
                            <div className="text-right hidden sm:block">
                                <p className="text-xs text-slate-500 uppercase tracking-wider font-mono">Logged in as</p>
                                <p className="text-sm font-mono text-slate-300 mt-1">{email}</p>
                            </div>
                            <div className="surface-panel flex h-10 w-10 items-center justify-center p-0 text-white font-bold text-sm bg-gradient-to-br from-blue-600 to-blue-800 shadow-lg">
                                {name?.charAt(0).toUpperCase() || 'U'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Page Content */}
                <div className="p-6">
                    {children}
                </div>
            </main>

            {/* Overlay when resizing */}
            {isResizing && <div className="fixed inset-0 z-[100] cursor-ew-resize" />}
        </div>
    );
}
