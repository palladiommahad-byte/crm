import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Users,
  FileText,
  ShoppingBag,
  DollarSign,
  BarChart3,
  Calculator,
  Settings,
  LogOut,
  ChevronLeft,
  Menu,
  ArrowRight,
  Shield
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { getProfile } from '@/services/user';
import { useSettings } from '@/contexts/SettingsContext';

interface NavItem {
  key: string;
  icon: React.ElementType;
  path: string;
  permission: string;
}

const navItems: NavItem[] = [
  { key: 'dashboard', icon: LayoutDashboard, path: '/dashboard', permission: 'canAccessDashboard' },
  { key: 'inventory', icon: Package, path: '/inventory', permission: 'canAccessInventory' },
  { key: 'crm', icon: Users, path: '/crm', permission: 'canAccessCRM' },
  { key: 'invoicing', icon: FileText, path: '/invoicing', permission: 'canAccessInvoicing' },
  { key: 'purchases', icon: ShoppingBag, path: '/purchases', permission: 'canAccessPurchase' },
  { key: 'sales', icon: DollarSign, path: '/sales', permission: 'canAccessSales' },
  { key: 'stockTracking', icon: BarChart3, path: '/stock-tracking', permission: 'canAccessStockTracking' },
  { key: 'taxReports', icon: Calculator, path: '/tax-reports', permission: 'canAccessTaxReports' },
  { key: 'settings', icon: Settings, path: '/settings', permission: 'canAccessSettings' },
];

export const AppSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, permissions, logout } = useAuth();
  const { t } = useLanguage();
  const { settings } = useSettings();
  const [collapsed, setCollapsed] = useState(false);
  const [profileImage, setProfileImage] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const profile = await getProfile();
      setProfileImage(profile.avatarUrl || null);
    };
    load();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const filteredNavItems = navItems.filter(item => {
    if (!permissions) return false;
    return permissions[item.permission as keyof typeof permissions];
  });

  const appName = settings.name || 'Atlas Business Suite';
  const brandInitials = (settings.name || 'AB')
    .split(' ')
    .map(word => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-card border-r border-border flex flex-col transition-all duration-500 z-50 shadow-2xl",
        collapsed ? "w-20" : "w-72"
      )}
    >
      {/* Header */}
      <div className={cn(
        "h-24 flex items-center justify-between px-6 transition-all duration-500",
        !collapsed ? "border-b border-border bg-muted/20" : ""
      )}>
        {!collapsed && (
          <div className="flex items-center gap-3 animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center overflow-hidden shadow-lg shadow-primary/20 border-2 border-card group hover:scale-105 transition-transform duration-300">
              {settings.logo ? (
                <img src={settings.logo} alt="Logo" className="w-full h-full object-contain p-2" />
              ) : (
                <span className="text-primary-foreground font-bold text-xl tracking-tighter">{brandInitials}</span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-foreground font-bold text-base tracking-tight uppercase block truncate">{appName}</span>
              <span className="text-[10px] font-bold text-primary uppercase tracking-[0.2em]">Premium Suite</span>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-300",
            collapsed ? "mx-auto w-12 h-12" : "w-10 h-10"
          )}
        >
          {collapsed ? <Menu className="h-6 w-6" /> : <ChevronLeft className="h-6 w-6 stroke-[3]" />}
        </Button>
      </div>

      {/* User Info - Premium Card */}
      {!collapsed && user && (
        <div className="px-6 py-8">
          <div className="p-1 rounded-3xl bg-muted/30 border border-border group/user relative overflow-hidden">
            <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover/user:opacity-100 transition-opacity" />
            <button
              onClick={() => navigate('/settings')}
              className="w-full flex items-center gap-4 text-left p-4 relative z-10"
            >
              <div className="relative">
                <div className="h-12 w-12 rounded-2xl bg-card border-2 border-border overflow-hidden flex items-center justify-center shadow-xl group-hover/user:scale-105 transition-transform duration-300">
                  {profileImage ? (
                    <img src={profileImage} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-primary font-bold text-xl">
                      {(user.name || user.email || 'A').charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-card shadow-sm" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-foreground font-bold text-sm tracking-tight truncate uppercase">{user.name}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Shield className="h-3 w-3 text-primary" />
                  <span className="text-[10px] font-bold text-primary/70 uppercase tracking-widest">{t('role' + user.role.charAt(0).toUpperCase() + user.role.slice(1))}</span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 -translate-x-2 group-hover/user:opacity-100 group-hover/user:translate-x-0 transition-all" />
            </button>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-4 py-2 space-y-2 overflow-y-auto custom-scrollbar">
        <ul className="space-y-2">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <li key={item.key}>
                <button
                  onClick={() => navigate(item.path)}
                  className={cn(
                    "w-full flex items-center gap-4 px-4 h-12 rounded-2xl transition-all duration-300 relative group/nav",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <Icon className={cn(
                    "h-5 w-5 transition-transform group-hover/nav:scale-110",
                    isActive ? "stroke-[3]" : "stroke-[2]"
                  )} />
                  {!collapsed && (
                    <span className={cn(
                      "font-bold text-sm uppercase tracking-wider",
                      isActive ? "" : "text-muted-foreground/80 group-hover/nav:text-foreground"
                    )}>
                      {t(item.key)}
                    </span>
                  )}
                  {isActive && !collapsed && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-foreground animate-pulse" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Logout - Premium Style */}
      <div className={cn(
        "p-6 border-t border-border bg-muted/10 transition-all",
        collapsed ? "px-4" : "px-6"
      )}>
        <button
          onClick={handleLogout}
          className={cn(
            "w-full flex items-center gap-4 h-12 rounded-2xl transition-all duration-300 group/logout",
            "text-rose-500 hover:bg-rose-500/10 hover:text-rose-600",
            collapsed ? "justify-center" : "px-4"
          )}
        >
          <LogOut className="h-5 w-5 stroke-[3] group-hover/logout:-translate-x-1 transition-transform" />
          {!collapsed && <span className="font-bold text-sm uppercase tracking-widest">{t('logout')}</span>}
        </button>
      </div>
    </aside>
  );
};
