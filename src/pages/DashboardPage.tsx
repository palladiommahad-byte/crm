import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useData } from '@/contexts/DataContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  TrendingUp, Package, AlertTriangle, Users, ArrowUpRight, ArrowDownRight,
  FileText, ShoppingCart, Truck, Plus, Receipt, Layers, DollarSign,
  Calendar, BarChart3, PieChart, TrendingDown, CalendarDays, CheckCircle2
} from 'lucide-react';
import { toast } from 'sonner';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell, Legend, BarChart, Bar } from 'recharts';
import { cn } from "@/lib/utils";

interface Document {
  id: string;
  type: 'estimate' | 'purchase_order' | 'delivery_note';
  number: string;
  clientId: string;
  date: string;
  validUntil?: string;
  items: { description: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  notes?: string;
}

// Chart colors - Using solid colors for better SVG compatibility
const CHART_COLORS = ['#3b82f6', '#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'];

export const DashboardPage = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const {
    products,
    clients,
    invoices,
    addInvoice,
    addClient,
    warehouseProducts,
    warehouseCategories,
    loadingProducts,
    loadingClients,
    loadingInvoices
  } = useData();
  const { settings } = useSettings();

  const documents = useMemo(() => {
    return invoices.filter(inv => inv.type !== 'invoice');
  }, [invoices]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [documentType, setDocumentType] = useState<'estimate' | 'purchase_order' | 'delivery_note'>('estimate');
  const [documentName, setDocumentName] = useState('');
  const [selectedClient, setSelectedClient] = useState('');

  // Date range filtering
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Format date for display
  const formatDateDisplay = () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    };
    return selectedDate.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', options);
  };
  const [documentItems, setDocumentItems] = useState([{ productId: '', description: '', quantity: 1, unitPrice: 0 }]);
  const [notes, setNotes] = useState('');

  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientFormData, setClientFormData] = useState({
    companyName: '',
    ice: '',
    email: '',
    phone: '',
    city: '',
  });

  const handleQuickAddClient = () => {
    if (!clientFormData.companyName || !clientFormData.ice) {
      toast.error(language === 'fr' ? 'Nom et ICE requis' : 'Name and ICE required');
      return;
    }
    const newClient = {
      ...clientFormData,
      ifNumber: '',
      tpNumber: '',
      rcNumber: '',
      cnssNumber: '',
      address: '',
      logo: null,
    };
    addClient(newClient);
    toast.success(t('clientAdded'));
    setIsClientModalOpen(false);
    setClientFormData({ companyName: '', ice: '', email: '', phone: '', city: '' });
  };

  // Statistics calculations (memoized)
  const stats = useMemo(() => {
    const totalRevenue = invoices.reduce((sum, inv) => sum + inv.total, 0);
    const pendingInvoices = invoices.filter(inv => inv.status === 'pending').length;
    const paidInvoices = invoices.filter(inv => inv.status === 'paid').length;
    const lowStockItems = warehouseProducts.filter(p => p.quantity <= p.alertThreshold).length;
    const activeClients = clients.length;
    const totalProducts = warehouseProducts.length;
    const inventoryValue = warehouseProducts.reduce((sum, p) => sum + (p.quantity * p.purchasePrice), 0);
    const avgOrderValue = invoices.length > 0 ? totalRevenue / invoices.length : 0;
    return { totalRevenue, pendingInvoices, paidInvoices, lowStockItems, activeClients, totalProducts, inventoryValue, avgOrderValue };
  }, [invoices, warehouseProducts, clients]);

  const { totalRevenue, pendingInvoices, paidInvoices, lowStockItems, activeClients, totalProducts, inventoryValue, avgOrderValue } = stats;



  // Monthly revenue data
  const monthlyRevenueData = useMemo(() => {
    const months = language === 'fr'
      ? ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const currentYear = new Date().getFullYear();
    const data = months.map((month, index) => {
      const monthInvoices = invoices.filter(inv => {
        const invDate = new Date(inv.date);
        return invDate.getFullYear() === currentYear && invDate.getMonth() === index;
      });
      const revenue = monthInvoices.reduce((sum, inv) => sum + inv.total, 0);
      return { month, revenue, invoices: monthInvoices.length };
    });

    // Add some demo data if empty
    if (invoices.length < 3) {
      return [
        { month: months[0], revenue: 45000, invoices: 8 },
        { month: months[1], revenue: 52000, invoices: 12 },
        { month: months[2], revenue: 48000, invoices: 10 },
        { month: months[3], revenue: 61000, invoices: 15 },
        { month: months[4], revenue: 55000, invoices: 11 },
        { month: months[5], revenue: 67000, invoices: 14 },
        { month: months[6], revenue: 72000, invoices: 18 },
        { month: months[7], revenue: 58000, invoices: 13 },
        { month: months[8], revenue: 78000, invoices: 20 },
        { month: months[9], revenue: 85000, invoices: 22 },
        { month: months[10], revenue: 92000, invoices: 25 },
        { month: months[11], revenue: 105000, invoices: 28 },
      ];
    }
    return data;
  }, [invoices, language]);

  // Invoice status data
  const invoiceStatusData = useMemo(() => {
    const paid = invoices.filter(inv => inv.status === 'paid').length || 12;
    const pending = invoices.filter(inv => inv.status === 'pending').length || 5;
    const overdue = invoices.filter(inv => inv.status === 'overdue').length || 2;

    return [
      { name: language === 'fr' ? 'Payées' : 'Paid', value: paid, color: '#10b981' },
      { name: language === 'fr' ? 'En attente' : 'Pending', value: pending, color: '#f59e0b' },
      { name: language === 'fr' ? 'En retard' : 'Overdue', value: overdue, color: '#ef4444' },
    ];
  }, [invoices, language]);

  // Product category data
  const categoryData = useMemo(() => {
    const categories: Record<string, number> = {};
    warehouseProducts.forEach(p => {
      const cat = warehouseCategories.find(c => c.id === p.categoryId);
      const catName = cat ? cat.name : 'Unknown';
      categories[catName] = (categories[catName] || 0) + p.quantity;
    });

    if (Object.keys(categories).length === 0) {
      return [
        { name: 'Informatique', value: 45, color: CHART_COLORS[0] },
        { name: 'Mobilier', value: 30, color: CHART_COLORS[1] },
        { name: 'Fournitures', value: 25, color: CHART_COLORS[2] },
      ];
    }

    return Object.entries(categories).map(([name, value], index) => ({
      name,
      value,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }));
  }, [warehouseProducts, warehouseCategories]);

  // Top clients data
  const topClientsData = useMemo(() => {
    const clientRevenue: Record<string, number> = {};
    invoices.forEach(inv => {
      clientRevenue[inv.clientId] = (clientRevenue[inv.clientId] || 0) + inv.total;
    });

    const data = Object.entries(clientRevenue)
      .map(([clientId, revenue]) => {
        const client = clients.find(c => c.id === clientId);
        return { name: client?.companyName || 'Unknown', revenue };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    if (data.length === 0) {
      return [
        { name: 'Atlas Industries', revenue: 85000 },
        { name: 'Marrakech Trading', revenue: 62000 },
        { name: 'Fès Tech', revenue: 48000 },
        { name: 'Rabat Solutions', revenue: 35000 },
        { name: 'Tanger Logistics', revenue: 28000 },
      ];
    }

    return data;
  }, [invoices, clients]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatCompact = (value: number) => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(0)}K`;
    return value.toString();
  };

  const statsCards = [
    {
      title: t('totalRevenue'),
      value: formatCurrency(totalRevenue || 818000),
      icon: DollarSign,
      change: '+12.5%',
      positive: true,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/20',
    },
    {
      title: t('inventoryValue'),
      value: formatCurrency(inventoryValue || 125000),
      icon: Layers,
      change: '+8.2%',
      positive: true,
      color: 'text-blue-600',
      bgColor: 'bg-blue-500/10',
      borderColor: 'border-blue-500/20',
    },
    {
      title: t('avgOrderValue'),
      value: formatCurrency(avgOrderValue || 24800),
      icon: BarChart3,
      change: '+5.1%',
      positive: true,
      color: 'text-violet-600',
      bgColor: 'bg-violet-500/10',
      borderColor: 'border-violet-500/20',
    },
    {
      title: t('activeClients'),
      value: (activeClients || 24).toString(),
      icon: Users,
      change: '+5',
      positive: true,
      color: 'text-amber-600',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/20',
    },
  ];

  const secondaryStats = [
    {
      title: t('totalProducts'),
      value: (totalProducts || 48).toString(),
      icon: Package,
      color: 'text-primary',
    },
    {
      title: t('paidInvoices'),
      value: (paidInvoices || 12).toString(),
      icon: Receipt,
      color: 'text-emerald-600',
    },
    {
      title: t('pendingInvoices'),
      value: (pendingInvoices || 5).toString(),
      icon: FileText,
      color: 'text-amber-600',
    },
    {
      title: t('lowStockItems'),
      value: (lowStockItems || 3).toString(),
      icon: AlertTriangle,
      color: 'text-destructive',
    },
  ];

  const documentTypes = [
    { type: 'estimate' as const, label: t('estimateInvoice'), icon: FileText, color: 'bg-blue-500', description: t('createEstimate') },
    { type: 'purchase_order' as const, label: t('purchaseOrder'), icon: ShoppingCart, color: 'bg-violet-500', description: t('createPurchaseOrder') },
    { type: 'delivery_note' as const, label: t('deliveryNote'), icon: Truck, color: 'bg-emerald-500', description: t('createDeliveryNote') },
  ];

  const openModal = (type: 'estimate' | 'purchase_order' | 'delivery_note') => {
    setDocumentType(type);
    setDocumentName('');
    setSelectedClient('');
    setDocumentItems([{ productId: '', description: '', quantity: 1, unitPrice: 0 }]);
    setNotes('');
    setIsModalOpen(true);
  };

  const addItem = () => {
    setDocumentItems([...documentItems, { productId: '', description: '', quantity: 1, unitPrice: 0 }]);
  };

  const updateItem = (index: number, field: string, value: string | number) => {
    const updated = [...documentItems];
    updated[index] = { ...updated[index], [field]: value };
    setDocumentItems(updated);
  };

  const handleProductSelect = (index: number, productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      const updated = [...documentItems];
      updated[index] = {
        ...updated[index],
        productId: product.id,
        description: product.name,
        unitPrice: product.unitPrice
      };
      setDocumentItems(updated);
    }
  };

  const removeItem = (index: number) => {
    if (documentItems.length > 1) {
      setDocumentItems(documentItems.filter((_, i) => i !== index));
    }
  };

  const calculateTotals = () => {
    const subtotal = documentItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    const vatAmount = subtotal * (settings.vatRate / 100);
    const total = subtotal + vatAmount;
    return { subtotal, vatAmount, total };
  };

  const generateDocumentNumber = (type: string) => {
    // Format: prefixmonthyear/0001 (e.g., BC1225/0001, BL1225/0001, DEV1225/0001)
    // The sequence resets to 0001 each month automatically
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear()).slice(-2); // Last 2 digits of year
    const monthYear = `${month}${year}`;

    const prefix = type === 'estimate' ? 'DEV' : type === 'purchase_order' ? 'BC' : 'BL';

    // Count documents for this type, month and year only (resets each month)
    const currentMonthDocuments = invoices.filter(d => {
      if (d.type !== type) return false;
      const docDate = new Date(d.date);
      return docDate.getMonth() + 1 === now.getMonth() + 1 &&
        docDate.getFullYear() === now.getFullYear();
    });

    const count = currentMonthDocuments.length;

    return `${prefix}${monthYear}/${String(count + 1).padStart(4, '0')}`;
  };

  const handleCreateDocument = () => {
    if (!selectedClient) {
      toast.error(t('error'));
      return;
    }

    const { subtotal, vatAmount, total } = calculateTotals();
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 30);

    const newDocument = {
      type: documentType,
      number: generateDocumentNumber(documentType),
      name: documentName,
      clientId: selectedClient,
      date: new Date().toISOString().split('T')[0],
      dueDate: validUntil.toISOString().split('T')[0],
      items: documentItems.filter(item => item.description && item.quantity > 0).map(item => ({
        id: crypto.randomUUID(),
        ...item
      })),
      subtotal,
      vatRate: settings.vatRate,
      vatAmount,
      total,
      status: 'pending' as const,
      notes,
    };

    addInvoice(newDocument);
    setIsModalOpen(false);
    setDocumentName('');
    toast.success(t('documentCreated'));
  };

  const { subtotal, vatAmount, total } = calculateTotals();

  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border border-border rounded-lg shadow-lg p-3">
          <p className="font-medium text-foreground">{label}</p>
          {payload?.map((entry, index: number) => (
            <p key={index} className="text-sm border-b border-border/50 last:border-0 py-1" style={{ color: entry.color }}>
              {entry.name}: {formatCurrency(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const isLoading = loadingProducts || loadingClients || loadingInvoices;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">{language === 'fr' ? 'Chargement du tableau de bord...' : 'Loading dashboard...'}</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6 animate-fade-in relative">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-foreground">{t('dashboard')}</h1>
            <p className="text-muted-foreground">{settings.name}</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Calendar Date Picker Button */}
            <button className="flex items-center gap-2 text-sm text-primary bg-primary/10 px-4 py-2 rounded-lg border border-primary/20 hover:bg-primary/15 transition-colors">
              <CalendarDays className="h-4 w-4" />
              <span className="font-medium">{formatDateDisplay()}</span>
            </button>
          </div>
        </div>

        {/* Primary Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statsCards.map((stat, index) => {
            const Icon = stat.icon;
            const colors = [
              { bg: 'bg-primary/10', text: 'text-primary', hover: 'group-hover:text-primary', icon: 'text-primary' },
              { bg: 'bg-emerald-500/10', text: 'text-emerald-600', hover: 'group-hover:text-emerald-600', icon: 'text-emerald-500' },
              { bg: 'bg-blue-500/10', text: 'text-blue-600', hover: 'group-hover:text-blue-600', icon: 'text-blue-500' },
              { bg: 'bg-purple-500/10', text: 'text-purple-600', hover: 'group-hover:text-purple-600', icon: 'text-purple-500' },
            ];
            const color = colors[index % colors.length];

            return (
              <div key={index} className="glass-card hover:shadow-glow hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col gap-4 relative overflow-hidden group">
                {/* Decorative Background Icon */}
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Icon className={`h-24 w-24 ${color.icon}`} />
                </div>

                <div className="flex items-center gap-3 relative z-10">
                  <div className={`p-3 rounded-xl ${color.bg} ${color.text}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-muted-foreground font-medium">{stat.title}</h3>
                </div>

                <div className="relative z-10">
                  <p className={`text-xl font-bold text-foreground ${color.hover} transition-colors duration-300`}>
                    {stat.value}
                  </p>
                  <p className={`text-sm ${stat.positive ? 'text-emerald-500' : 'text-rose-500'} mt-1 font-medium flex items-center gap-1`}>
                    {stat.positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {stat.change}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue Chart */}
          <div className="glass-panel rounded-3xl p-8 lg:col-span-2 border border-border bg-card shadow-xl overflow-hidden relative group">
            {/* Background Decoration */}
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-500" />

            <div className="flex items-center justify-between mb-8 relative z-10">
              <div>
                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <TrendingUp className="h-6 w-6 text-primary" />
                  {language === 'fr' ? 'Analyse des Revenus' : 'Revenue Analysis'}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Evolution du chiffre d\'affaires' : 'Sales performance over time'}</p>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xl font-bold text-primary">{formatCurrency(totalRevenue)}</span>
                <span className="text-xs font-bold text-emerald-500 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  <ArrowUpRight className="h-3 w-3" /> +12.5%
                </span>
              </div>
            </div>

            <div className="h-[320px] relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRevenueData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} opacity={0.5} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                    dy={15}
                  />
                  <YAxis
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12, fontWeight: 500 }}
                    tickFormatter={formatCompact}
                    axisLine={false}
                    tickLine={false}
                    dx={-10}
                  />
                  <Tooltip
                    content={<CustomTooltip />}
                    cursor={{ stroke: 'hsl(var(--primary))', strokeWidth: 2, strokeDasharray: '5 5' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="hsl(var(--primary))"
                    strokeWidth={4}
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Invoice Status Pie */}
          <div className="glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-accent/5 rounded-full blur-3xl group-hover:bg-accent/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <PieChart className="h-6 w-6 text-accent" />
                {language === 'fr' ? 'Distribution' : 'Distribution'}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Répartition par statut' : 'Breakdown by status'}</p>
            </div>

            <div className="h-[280px] relative z-10 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPieChart>
                  <Pie
                    data={invoiceStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={110}
                    paddingAngle={8}
                    dataKey="value"
                    stroke="none"
                    animationBegin={200}
                    animationDuration={1200}
                  >
                    {invoiceStatusData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color}
                        className="hover:opacity-80 transition-opacity cursor-pointer shadow-xl"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '16px',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                      border: '1px solid hsl(var(--border))',
                      padding: '12px'
                    }}
                    itemStyle={{ fontSize: '14px', fontWeight: 'bold' }}
                  />
                </RechartsPieChart>
              </ResponsiveContainer>
              {/* Center Info */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mt-16">
                <span className="text-3xl font-bold text-foreground">{invoices.length}</span>
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('invoices')}</span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-2 relative z-10">
              {invoiceStatusData.map((status, i) => (
                <div key={i} className="flex flex-col items-center p-2 rounded-2xl bg-muted/30 border border-border/50">
                  <div className="w-2 h-2 rounded-full mb-1" style={{ backgroundColor: status.color }} />
                  <span className="text-[10px] font-bold text-muted-foreground uppercase truncate w-full text-center">{status.name}</span>
                  <span className="text-sm font-bold text-foreground">{status.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Secondary Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Clients */}
          <div className="glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <Users className="h-6 w-6 text-primary" />
                {language === 'fr' ? 'Meilleurs Clients' : 'Top Clients'}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Par volume d\'affaires' : 'By transaction volume'}</p>
            </div>

            <div className="h-[280px] relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topClientsData} layout="vertical" margin={{ left: -20, right: 30 }}>
                  <defs>
                    <linearGradient id="colorRevenueBar" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} opacity={0.5} />
                  <XAxis
                    type="number"
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontWeight: 500 }}
                    tickFormatter={formatCompact}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fill: 'hsl(var(--foreground))', fontSize: 12, fontWeight: 600 }}
                    width={140}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--primary)/5)' }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '16px',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                    }}
                    formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="url(#colorRevenueBar)"
                    radius={[0, 8, 8, 0]}
                    barSize={24}
                    onClick={(data) => {
                      const client = clients.find(c => c.companyName === data.name);
                      if (client) {
                        navigate('/crm', { state: { clientId: client.id } });
                      }
                    }}
                    className="cursor-pointer"
                    animationDuration={1500}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Product Categories */}
          <div className="glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-accent/5 rounded-full blur-3xl group-hover:bg-accent/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <Package className="h-6 w-6 text-accent" />
                {language === 'fr' ? 'Stock par Catégorie' : 'Stock by Category'}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Répartition des quantités' : 'Quantity distribution'}</p>
            </div>

            <div className="h-[280px] relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                    animationBegin={300}
                    animationDuration={1500}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} className="hover:opacity-80 transition-opacity cursor-pointer" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '16px',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                    }}
                  />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    formatter={(value, entry: { payload?: { value?: number } }) => (
                      <span className="text-sm font-semibold text-foreground ml-2">
                        {value} <span className="text-muted-foreground font-normal">({entry.payload?.value ?? 0})</span>
                      </span>
                    )}
                  />
                </RechartsPieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Secondary Stats Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {secondaryStats.map((stat, index) => {
            const Icon = stat.icon;
            const colors = [
              { bg: 'bg-primary/10', text: 'text-primary', border: 'border-primary/20', glow: 'shadow-primary/5' },
              { bg: 'bg-emerald-500/10', text: 'text-emerald-600', border: 'border-emerald-500/20', glow: 'shadow-emerald-500/5' },
              { bg: 'bg-amber-500/10', text: 'text-amber-600', border: 'border-amber-500/20', glow: 'shadow-amber-500/5' },
              { bg: 'bg-rose-500/10', text: 'text-rose-600', border: 'border-rose-500/20', glow: 'shadow-rose-500/5' },
            ];
            const color = colors[index % colors.length];

            return (
              <div key={index} className={cn(
                "group glass-card p-6 rounded-3xl border border-border bg-card hover:border-primary/30 transition-all duration-300 shadow-lg",
                color.glow,
                "hover:shadow-xl hover:-translate-y-1"
              )}>
                <div className="flex items-center gap-4">
                  <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-300", color.bg, color.text, color.border, "border")}>
                    <Icon className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{stat.title}</p>
                    <p className="text-xl font-bold text-foreground tracking-tight">{stat.value}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Document Generation Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Quick Actions */}
          <div className="lg:col-span-2 glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <FileText className="h-6 w-6 text-primary" />
                  {t('quickActions')}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {language === 'fr' ? 'Générez des documents en un clic' : 'Generate documents in one click'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
              {documentTypes.map((doc, index) => {
                const Icon = doc.icon;
                const colors = [
                  { bg: 'bg-blue-500/10', text: 'text-blue-600', hover: 'group-hover:text-blue-600', icon: 'text-blue-500', border: 'border-blue-500/20', shadow: 'shadow-blue-500/10' },
                  { bg: 'bg-violet-500/10', text: 'text-violet-600', hover: 'group-hover:text-violet-600', icon: 'text-violet-500', border: 'border-violet-500/20', shadow: 'shadow-violet-500/10' },
                  { bg: 'bg-emerald-500/10', text: 'text-emerald-600', hover: 'group-hover:text-emerald-600', icon: 'text-emerald-500', border: 'border-emerald-500/20', shadow: 'shadow-emerald-500/10' },
                ];
                const color = colors[index % colors.length];

                return (
                  <button
                    key={doc.type}
                    onClick={() => openModal(doc.type)}
                    className={cn(
                      "group relative flex flex-col p-6 rounded-2xl border border-border bg-card/50 transition-all duration-300",
                      "hover:border-primary/30 hover:shadow-xl hover:-translate-y-1",
                      color.shadow
                    )}
                  >
                    {/* Background Glow */}
                    <div className={cn("absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl blur-xl -z-10", color.bg)} />

                    {/* Decorative Background Icon */}
                    <div className="absolute top-2 right-2 p-4 opacity-[0.03] group-hover:opacity-[0.08] transition-all duration-500 group-hover:scale-125 group-hover:rotate-12">
                      <Icon className={cn("h-32 w-32", color.icon)} />
                    </div>

                    <div className="flex items-center gap-4 relative z-10 mb-4">
                      <div className={cn("p-4 rounded-xl transition-all duration-300 group-hover:scale-110", color.bg, color.text, color.border, "border shadow-inner")}>
                        <Icon className="h-7 w-7" />
                      </div>
                    </div>

                    <div className="relative z-10 mt-auto">
                      <h4 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors mb-1">{doc.label}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{doc.description}</p>
                    </div>

                    <div className={cn(
                      "absolute bottom-4 right-4 p-2 rounded-lg transition-all duration-300 opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0",
                      color.bg, color.text
                    )}>
                      <Plus className="h-5 w-5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Documents */}
          <div className="glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-accent/5 rounded-full blur-3xl group-hover:bg-accent/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                <Layers className="h-6 w-6 text-accent" />
                {t('recentDocuments')}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Dernières activités' : 'Latest activities'}</p>
            </div>

            <div className="space-y-4 relative z-10">
              {documents.slice(-5).reverse().map((doc) => {
                const client = clients.find(c => c.id === doc.clientId);
                const typeConfig = documentTypes.find(d => d.type === doc.type);
                const Icon = typeConfig?.icon || FileText;
                return (
                  <div
                    key={doc.id}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-muted/20 hover:bg-muted/40 transition-all duration-300 border border-border/50 cursor-pointer group hover:border-primary/30 shadow-sm"
                    onClick={() => navigate('/invoicing', { state: { documentId: doc.id, type: doc.type } })}
                  >
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 shadow-inner border border-border/50",
                      doc.type === 'estimate' ? 'bg-blue-500/10 text-blue-600' :
                        doc.type === 'purchase_order' ? 'bg-violet-500/10 text-violet-600' :
                          'bg-emerald-500/10 text-emerald-600'
                    )}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">{doc.number}</p>
                        {doc.name && <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/5 text-primary/70 font-medium truncate max-w-[100px]">{doc.name}</span>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate font-medium">{client?.companyName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground">{formatCurrency(doc.total)}</p>
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">{new Date(doc.date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short' })}</p>
                    </div>
                  </div>
                );
              })}
              {documents.length === 0 && (
                <div className="text-center py-12 px-6 flex flex-col items-center">
                  <div className="w-16 h-16 rounded-3xl bg-muted/30 flex items-center justify-center mb-4">
                    <FileText className="h-8 w-8 text-muted-foreground/40" />
                  </div>
                  <p className="text-sm font-semibold text-muted-foreground">{t('noDocuments')}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Activity Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Stock Status */}
          <div className="glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl group-hover:bg-amber-500/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <AlertTriangle className="h-6 w-6 text-amber-500" />
                  {t('stockStatus')}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Alertes de stock bas' : 'Low stock alerts'}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl border-border hover:bg-muted text-xs font-bold"
                onClick={() => navigate('/inventory')}
              >
                {language === 'fr' ? 'Tout voir' : 'View All'}
              </Button>
            </div>

            <div className="space-y-4 relative z-10">
              {products.filter(p => p.quantity <= p.alertThreshold).slice(0, 5).map(product => (
                <div
                  key={product.id}
                  className="flex items-center justify-between p-4 rounded-2xl bg-muted/20 border border-border/50 cursor-pointer hover:bg-muted/40 group transition-all duration-300 hover:border-amber-500/30"
                  onClick={() => navigate('/inventory', { state: { productId: product.id } })}
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-inner",
                      product.quantity === 0 ? 'bg-rose-500/10 text-rose-600' : 'bg-amber-500/10 text-amber-600'
                    )}>
                      <Package className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground group-hover:text-primary transition-colors">{product.name}</p>
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{product.sku}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider",
                      product.quantity === 0 ? 'bg-rose-500/15 text-rose-600 border border-rose-500/20' : 'bg-amber-500/15 text-amber-600 border border-amber-500/20'
                    )}>
                      {product.quantity === 0 ? t('outOfStock') : `${product.quantity} ${t('inStock').toLowerCase()}`}
                    </span>
                    <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn("h-full rounded-full transition-all duration-1000", product.quantity === 0 ? 'bg-rose-500' : 'bg-amber-500')}
                        style={{ width: `${Math.min(100, (product.quantity / (product.alertThreshold || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {products.filter(p => p.quantity <= p.alertThreshold).length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 flex items-center justify-center mb-4 mx-auto">
                    <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                  </div>
                  <p className="text-sm font-semibold text-muted-foreground">{language === 'fr' ? 'Tout est en stock' : 'Everything in stock'}</p>
                </div>
              )}
            </div>
          </div>

          {/* Pending Invoices */}
          <div className="glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl relative group overflow-hidden">
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-500" />

            <div className="mb-8 relative z-10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <Receipt className="h-6 w-6 text-primary" />
                  {t('pendingInvoices')}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{language === 'fr' ? 'Factures à encaisser' : 'Invoices awaiting collection'}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl border-border hover:bg-muted text-xs font-bold"
                onClick={() => navigate('/invoicing')}
              >
                {language === 'fr' ? 'Tout voir' : 'View All'}
              </Button>
            </div>

            <div className="space-y-4 relative z-10">
              {invoices.filter(inv => inv.status === 'pending').slice(0, 5).map(invoice => {
                const client = clients.find(c => c.id === invoice.clientId);
                return (
                  <div
                    key={invoice.id}
                    className="flex items-center justify-between p-4 rounded-2xl bg-muted/20 border border-border/50 cursor-pointer hover:bg-muted/40 group transition-all duration-300 hover:border-primary/30 shadow-sm"
                    onClick={() => navigate('/invoicing', { state: { documentId: invoice.id, type: invoice.type } })}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 shadow-inner border border-primary/20 transition-transform group-hover:scale-110">
                        <DollarSign className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground group-hover:text-primary transition-colors">{invoice.number}</p>
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{client?.companyName}</p>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <p className="text-base font-bold text-foreground">{formatCurrency(invoice.total)}</p>
                      <span className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-600 border border-amber-500/20">
                        {t('pending')}
                      </span>
                    </div>
                  </div>
                );
              })}
              {invoices.filter(inv => inv.status === 'pending').length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 flex items-center justify-center mb-4 mx-auto">
                    <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                  </div>
                  <p className="text-sm font-semibold text-muted-foreground">{language === 'fr' ? 'Aucune facture en attente' : 'No pending invoices'}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tax Reminder */}
        <div className="group relative glass-panel rounded-3xl p-8 border border-border bg-card shadow-xl overflow-hidden hover:border-primary/30 transition-all duration-500">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <div className="absolute -right-12 -top-12 w-48 h-48 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-500" />

          <div className="flex items-center gap-6 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 transition-transform duration-500 group-hover:scale-110 shadow-lg">
              <TrendingUp className="h-8 w-8 text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-xl font-bold text-foreground tracking-tight uppercase">{t('upcomingTaxes')}</h3>
                <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider animate-pulse border border-primary/20">Important</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <p className="text-muted-foreground text-sm font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary/60" />
                  <span className="font-bold text-foreground">{t('corporateTax')}:</span>
                  {new Date(new Date().getFullYear(), 2, 31).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'long', year: 'numeric' })}
                </p>
                <p className="text-muted-foreground text-sm font-medium flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-primary/60" />
                  <span className="font-bold text-foreground">Fiscalité:</span>
                  TVA {settings.vatRate}% • IS 17.5% - 20%
                </p>
              </div>
            </div>
            <Button className="hidden md:flex rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 h-12 shadow-lg shadow-primary/20">
              {language === 'fr' ? 'Planifier' : 'Schedule'}
            </Button>
          </div>
        </div>
      </div>

      {/* Document Creation Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {documentType === 'estimate' && <FileText className="h-5 w-5 text-blue-500" />}
              {documentType === 'purchase_order' && <ShoppingCart className="h-5 w-5 text-violet-500" />}
              {documentType === 'delivery_note' && <Truck className="h-5 w-5 text-emerald-500" />}
              {documentType === 'estimate' && t('createEstimate')}
              {documentType === 'purchase_order' && t('createPurchaseOrder')}
              {documentType === 'delivery_note' && t('createDeliveryNote')}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Document Name */}
            <div className="space-y-2">
              <Label>{t('documentName')}</Label>
              <Input
                placeholder={language === 'fr' ? 'Ex: Projet Atlas, Facture Janvier...' : 'Ex: Project X, January Invoice...'}
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                className="bg-background border-input text-foreground focus:ring-primary/50 h-10 shadow-sm"
              />
            </div>

            {/* Client Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>{t('client')}</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-primary hover:text-primary hover:bg-primary/10 text-xs flex items-center gap-1"
                  onClick={() => setIsClientModalOpen(true)}
                >
                  <Plus className="h-3 w-3" />
                  {t('addClient')}
                </Button>
              </div>
              <Select value={selectedClient} onValueChange={setSelectedClient}>
                <SelectTrigger className="bg-background border-input text-foreground">
                  <SelectValue placeholder={t('client')} />
                </SelectTrigger>
                <SelectContent className="bg-card border-border text-foreground">
                  {clients.map(client => (
                    <SelectItem key={client.id} value={client.id} className="focus:bg-muted">
                      {client.companyName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Items */}
            <div className="space-y-3">
              <Label>{t('products')}</Label>
              {documentItems.map((item, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-12 md:col-span-3">
                    <Select
                      value={item.productId || ''}
                      onValueChange={(value) => handleProductSelect(index, value)}
                    >
                      <SelectTrigger className="bg-background border-input text-foreground">
                        <SelectValue placeholder={language === 'fr' ? 'Sélectionner un produit' : 'Select a product'} />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border text-foreground max-h-[300px]">
                        {products.map(product => (
                          <SelectItem key={product.id} value={product.id} className="focus:bg-muted">
                            <div className="flex items-center justify-between w-full">
                              <span className="font-medium">{product.name}</span>
                              <span className="text-xs text-muted-foreground ml-2">({product.sku})</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-12 md:col-span-4">
                    <Input
                      placeholder={t('description')}
                      value={item.description}
                      onChange={(e) => updateItem(index, 'description', e.target.value)}
                      className="bg-background border-input text-foreground"
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2">
                    <Input
                      type="number"
                      placeholder={t('quantity')}
                      value={item.quantity}
                      onChange={(e) => updateItem(index, 'quantity', Number(e.target.value))}
                      className="bg-background border-input text-foreground"
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2">
                    <Input
                      type="number"
                      placeholder={t('unitPrice')}
                      value={item.unitPrice}
                      onChange={(e) => updateItem(index, 'unitPrice', Number(e.target.value))}
                      className="bg-background border-input text-foreground"
                    />
                  </div>
                  <div className="col-span-12 md:col-span-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeItem(index)}
                      disabled={documentItems.length === 1}
                      className="w-full border-border text-foreground hover:bg-muted"
                    >
                      {t('delete')}
                    </Button>
                  </div>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addItem} className="w-full border-border text-foreground hover:bg-muted border-dashed">
                <Plus className="h-4 w-4 mr-2" />
                {t('addItem')}
              </Button>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label>{t('notes')}</Label>
              <Textarea
                placeholder={t('notes')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-background border-input text-foreground"
              />
            </div>

            <div className="border-t border-border pt-4 mt-4 text-right">
              <p className="text-sm text-muted-foreground">{t('total')}: <span className="text-lg font-bold text-foreground">{formatCurrency(total)}</span></p>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setIsModalOpen(false)} className="border-border text-foreground hover:bg-muted">{t('cancel')}</Button>
            <Button onClick={handleCreateDocument} className="btn-primary shadow-lg">{t('save')}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Add Client Modal */}
      <Dialog open={isClientModalOpen} onOpenChange={setIsClientModalOpen}>
        <DialogContent className="max-w-md bg-card border-border text-foreground shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{t('addClient')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('companyName')} *</Label>
              <Input
                value={clientFormData.companyName}
                onChange={(e) => setClientFormData({ ...clientFormData, companyName: e.target.value })}
                placeholder="Ex: Atlas SARL"
                className="bg-background border-input"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('ice')} *</Label>
              <Input
                value={clientFormData.ice}
                onChange={(e) => setClientFormData({ ...clientFormData, ice: e.target.value })}
                placeholder="0012345670000..."
                className="bg-background border-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('email')}</Label>
                <Input
                  value={clientFormData.email}
                  onChange={(e) => setClientFormData({ ...clientFormData, email: e.target.value })}
                  className="bg-background border-input"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('phone')}</Label>
                <Input
                  value={clientFormData.phone}
                  onChange={(e) => setClientFormData({ ...clientFormData, phone: e.target.value })}
                  className="bg-background border-input"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('city')}</Label>
              <Input
                value={clientFormData.city}
                onChange={(e) => setClientFormData({ ...clientFormData, city: e.target.value })}
                className="bg-background border-input"
              />
            </div>
          </div>
          <DialogFooter className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsClientModalOpen(false)}>{t('cancel')}</Button>
            <Button onClick={handleQuickAddClient} className="btn-primary">{t('save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
