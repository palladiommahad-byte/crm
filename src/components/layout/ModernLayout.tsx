import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    LayoutDashboard,
    Package,
    Users,
    FileText,
    ShoppingBag,
    DollarSign,
    BarChart3,
    PieChart,
    Settings,
    Menu,
    X,
    LogOut,
    Bell,
    Search,
    ArrowRight,
    Globe
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/services/user";
import { useSettings } from "@/contexts/SettingsContext";

interface ModernLayoutProps {
    children: React.ReactNode;
}

export function ModernLayout({ children }: ModernLayoutProps) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const { logout, user, permissions } = useAuth();
    const { language, setLanguage } = useLanguage();
    const { settings } = useSettings();
    const [profileImage, setProfileImage] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            const profile = await getProfile();
            setProfileImage(profile.avatarUrl || null);
        };
        load();
    }, []);

    const appName = settings.name || "Atlas Business Suite";
    const brandInitials = (settings.name || "AB")
        .split(" ")
        .map((word) => word[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const navigationItems = [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "canAccessDashboard" },
        { name: "Inventory", href: "/inventory", icon: Package, permission: "canAccessInventory" },
        { name: "CRM", href: "/crm", icon: Users, permission: "canAccessCRM" },
        { name: "Invoicing", href: "/invoicing", icon: FileText, permission: "canAccessInvoicing" },
        { name: "Purchases", href: "/purchases", icon: ShoppingBag, permission: "canAccessPurchase" },
        { name: "Sales", href: "/sales", icon: DollarSign, permission: "canAccessSales" },
        { name: "Stock Tracking", href: "/stock-tracking", icon: BarChart3, permission: "canAccessStockTracking" },
        { name: "Reports", href: "/tax-reports", icon: PieChart, permission: "canAccessTaxReports" },
        { name: "Settings", href: "/settings", icon: Settings, permission: "canAccessSettings" },
    ];

    const navigation = navigationItems.filter(item => {
        if (!permissions) return false;
        return permissions[item.permission as keyof typeof permissions];
    });

    return (
        <div className="min-h-screen flex bg-background text-foreground overflow-hidden">
            {/* Dynamic Background Elements */}
            <div className="fixed inset-0 z-[-1] pointer-events-none">
                <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] animate-pulse-glow" />
                <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-accent/5 rounded-full blur-[120px] animate-pulse-glow delay-1000" />
            </div>

            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={cn(
                "fixed lg:static inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out lg:translate-x-0",
                isSidebarOpen ? "translate-x-0" : "-translate-x-full",
                "glass-panel border-r border-border flex flex-col bg-card/80 backdrop-blur-xl"
            )}>
                {/* Logo Area */}
                <div className="h-20 flex items-center px-6 border-b border-border">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center text-primary-foreground font-bold text-xl shadow-lg overflow-hidden">
                            {settings.logo ? (
                                <img src={settings.logo} alt="Logo" className="w-full h-full object-cover" />
                            ) : (
                                <span>{brandInitials}</span>
                            )}
                        </div>
                        <span className="text-xl font-bold text-gradient-primary truncate">
                            {appName}
                        </span>
                    </div>
                    <button
                        className="ml-auto lg:hidden text-muted-foreground hover:text-foreground"
                        onClick={() => setIsSidebarOpen(false)}
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
                    {navigation.map((item) => {
                        const isActive = location.pathname === item.href;
                        return (
                            <Link
                                key={item.name}
                                to={item.href}
                                className={cn(
                                    "sidebar-item group flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
                                    isActive
                                        ? "bg-primary/10 text-primary font-semibold shadow-sm"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                                )}
                                onClick={() => setIsSidebarOpen(false)}
                            >
                                <item.icon size={20} className={cn(isActive ? "text-primary" : "opacity-70 group-hover:opacity-100 group-hover:text-primary transition-colors")} />
                                <span className="font-medium">{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>

                {/* User User Profile */}
                <div className="p-4 border-t border-border">
                    <div
                        className="glass-card p-4 flex items-center gap-3 bg-muted/40 border border-border/50 cursor-pointer hover:border-primary/40 transition-colors"
                        onClick={() => navigate("/settings")}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                navigate("/settings");
                            }
                        }}
                    >
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold border border-primary/20 overflow-hidden">
                            {profileImage ? (
                                <img src={profileImage} alt="Profile" className="h-full w-full object-cover" />
                            ) : (
                                <span>{user?.name?.[0] || "U"}</span>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{user?.name || "User"}</p>
                            <p className="text-xs text-muted-foreground truncate">{user?.role || "Admin"}</p>
                        </div>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                navigate("/settings");
                            }}
                            className="flex flex-col items-center justify-center px-2 py-1 text-muted-foreground hover:text-foreground transition-colors"
                            aria-label="Manage profile"
                        >
                            <ArrowRight className="h-4 w-4" />
                            <span className="text-[10px] font-medium leading-tight mt-0.5">
                                Profile
                            </span>
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                logout();
                            }}
                            className="flex flex-col items-center justify-center px-2 py-1 text-destructive hover:text-destructive transition-colors"
                            aria-label="Logout"
                        >
                            <LogOut size={18} />
                            <span className="text-[10px] font-medium leading-tight mt-0.5">
                                Logout
                            </span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                {/* Premium Topbar */}
                <header className="h-24 border-b border-border glass-panel sticky top-0 z-30 px-8 flex items-center justify-between bg-card/40 backdrop-blur-3xl shadow-lg">
                    <div className="flex items-center gap-6">
                        <button
                            className="lg:hidden p-3 rounded-xl bg-muted/50 text-muted-foreground hover:text-primary transition-all"
                            onClick={() => setIsSidebarOpen(true)}
                        >
                            <Menu size={24} />
                        </button>
                        <div className="hidden md:flex items-center gap-3 px-5 h-12 bg-muted/30 rounded-2xl border border-border w-80 focus-within:w-96 transition-all focus-within:ring-2 focus-within:ring-primary/20 bg-background/50 group">
                            <Search size={20} className="text-muted-foreground group-focus-within:text-primary transition-colors" />
                            <input
                                type="text"
                                placeholder={language === 'fr' ? 'Rechercher...' : 'Quick Search...'}
                                className="bg-transparent border-none focus:outline-none focus:ring-0 text-sm font-bold w-full"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* Premium Language Toggle */}
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setLanguage(language === 'en' ? 'fr' : 'en')}
                            className="h-11 px-5 rounded-xl border border-border bg-muted/20 hover:bg-muted transition-all duration-300 flex items-center gap-3 group"
                        >
                            <Globe className="h-4 w-4 text-primary group-hover:rotate-12 transition-transform" />
                            <span className="font-bold text-[10px] tracking-wider uppercase">
                                {language === 'en' ? 'Français' : 'English'}
                            </span>
                        </Button>

                        <button className="relative p-3 rounded-xl bg-muted/20 border border-border text-muted-foreground hover:text-primary transition-all group">
                            <Bell size={22} />
                            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-card animate-pulse" />
                        </button>
                    </div>
                </header>

                {/* Page Content */}
                <main className="flex-1 overflow-auto p-4 md:p-8 scroll-smooth h-full custom-scrollbar">
                    <div className="max-w-7xl mx-auto animate-fade-in">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
