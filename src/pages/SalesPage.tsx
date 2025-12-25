import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData, InvoiceItem, WarehouseType } from '@/contexts/DataContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Search, DollarSign, Printer, Trash2, Eye, Clock, CheckCircle2, AlertCircle, CalendarDays, ChevronDown, Filter, MoreHorizontal, Truck, FileText, Receipt, FileCheck, ArrowDown, Download } from 'lucide-react';
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from "@/lib/utils";

type SalesType = 'delivery_note' | 'invoice' | 'estimate' | 'credit_note' | 'statement';

interface Sale {
  id: string;
  number: string;
  name?: string;
  type: SalesType;
  clientId: string;
  date: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  status: 'paid' | 'pending' | 'overdue';
}

export const SalesPage = () => {
  const { t, language } = useLanguage();
  const { permissions } = useAuth();
  const { clients, products, warehouseProducts, warehouses } = useData();
  const { settings } = useSettings();
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<SalesType>('delivery_note');
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseType>('marrakech');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [deleteSaleId, setDeleteSaleId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    clientId: '',
    date: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    items: [{ id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0 }] as InvoiceItem[],
  });

  // Date range filtering
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Statement-specific filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending' | 'overdue'>('all');

  // Mock sales data - in real app, this would come from DataContext
  const [sales, setSales] = useState<Sale[]>([]);

  const formatDateRange = () => {
    if (!startDate && !endDate) return language === 'fr' ? 'Sélectionner dates' : 'Select dates';
    if (startDate && endDate) return `${startDate} - ${endDate}`;
    if (startDate) return `${language === 'fr' ? 'Depuis' : 'From'} ${startDate}`;
    if (endDate) return `${language === 'fr' ? 'Jusqu\'à' : 'Until'} ${endDate}`;
    return language === 'fr' ? 'Sélectionner dates' : 'Select dates';
  };

  // Helper function to calculate days overdue
  const getDaysOverdue = (dueDate: string): number => {
    const due = new Date(dueDate);
    const today = new Date();
    const diffTime = today.getTime() - due.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const filteredSales = useMemo(() =>
    sales.filter(sale => {
      const client = clients.find(c => c.id === sale.clientId);
      const searchMatch = sale.number.toLowerCase().includes(search.toLowerCase()) ||
        (client?.companyName?.toLowerCase().includes(search.toLowerCase()) ?? false);

      const typeMatch = sale.type === selectedType;

      if (!startDate && !endDate) return searchMatch && typeMatch;

      const saleDate = new Date(sale.date);
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();

      return searchMatch && typeMatch && saleDate >= start && saleDate <= end;
    }),
    [sales, clients, search, selectedType, startDate, endDate]
  );

  const formatCurrency = useCallback((amount: number) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD',
      minimumFractionDigits: 2,
    }).format(amount);
  }, []);

  const calculateTotals = useCallback((items: InvoiceItem[]) => {
    const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    const vatAmount = subtotal * (settings.vatRate / 100);
    const total = subtotal + vatAmount;
    return { subtotal, vatAmount, total };
  }, [settings.vatRate]);

  // Export functions
  const exportToPDF = () => {
    const dataToExport = selectedType === 'statement' ? statementInvoices : filteredSales;
    const title = getPageTitle().toUpperCase();

    const content = `
${title} REPORT
Date Range: ${startDate && endDate ? `${startDate} to ${endDate}` : 'All Time'}

Total Documents: ${dataToExport.length}
Total Amount: ${formatCurrency(dataToExport.reduce((sum, s) => sum + s.total, 0))}
Paid: ${formatCurrency(dataToExport.filter(s => s.status === 'paid').reduce((sum, s) => sum + s.total, 0))}
Pending: ${formatCurrency(dataToExport.filter(s => s.status === 'pending').reduce((sum, s) => sum + s.total, 0))}
Overdue: ${formatCurrency(dataToExport.filter(s => s.status === 'overdue').reduce((sum, s) => sum + s.total, 0))}
    `;

    const blob = new Blob([content], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedType}-report-${new Date().toISOString().split('T')[0]}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'fr' ? `${dataToExport.length} document(s) exporté(s)` : `${dataToExport.length} document(s) exported`);
  };

  const exportToCSV = () => {
    const dataToExport = selectedType === 'statement' ? statementInvoices : filteredSales;
    const headers = [
      language === 'fr' ? 'Numéro' : 'Number',
      language === 'fr' ? 'Client' : 'Client',
      'Date',
      language === 'fr' ? 'Échéance' : 'Due Date',
      'Subtotal',
      'VAT',
      'Total',
      'Status'
    ];

    const rows = dataToExport.map(s => {
      const client = clients.find(c => c.id === s.clientId);
      return [
        s.number,
        client?.companyName || 'N/A',
        s.date,
        s.dueDate,
        s.subtotal.toFixed(2),
        s.vatAmount.toFixed(2),
        s.total.toFixed(2),
        s.status
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedType}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'fr' ? `${dataToExport.length} document(s) exporté(s)` : `${dataToExport.length} document(s) exported`);
  };

  const exportToExcel = () => {
    const dataToExport = selectedType === 'statement' ? statementInvoices : filteredSales;
    const headers = [
      language === 'fr' ? 'Numéro' : 'Number',
      language === 'fr' ? 'Client' : 'Client',
      'Date',
      language === 'fr' ? 'Échéance' : 'Due Date',
      'Subtotal',
      'VAT',
      'Total',
      'Status'
    ];

    const rows = dataToExport.map(s => {
      const client = clients.find(c => c.id === s.clientId);
      return [
        s.number,
        client?.companyName || 'N/A',
        s.date,
        s.dueDate,
        s.subtotal.toFixed(2),
        s.vatAmount.toFixed(2),
        s.total.toFixed(2),
        s.status
      ];
    });

    const excelContent = [
      headers.join('\t'),
      ...rows.map(row => row.join('\t'))
    ].join('\n');

    const blob = new Blob([excelContent], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedType}-${new Date().toISOString().split('T')[0]}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'fr' ? `${dataToExport.length} document(s) exporté(s)` : `${dataToExport.length} document(s) exported`);
  };

  const handleOpenModal = () => {
    setSelectedSale(null);
    setIsViewMode(false);
    setFormData({
      name: '',
      clientId: '',
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      items: [{ id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0 }],
    });
    setIsModalOpen(true);
  };

  const getPageTitle = () => {
    switch (selectedType) {
      case 'delivery_note': return language === 'fr' ? 'Bon de Livraison' : 'Delivery Note';
      case 'invoice': return language === 'fr' ? 'Facture' : 'Invoice';
      case 'estimate': return language === 'fr' ? 'Devis' : 'Estimate';
      case 'credit_note': return language === 'fr' ? 'Avoir' : 'Credit Note';
      case 'statement': return language === 'fr' ? 'Relevé' : 'Statement';
      default: return t('sales');
    }
  };

  const getCreateButtonLabel = () => {
    switch (selectedType) {
      case 'delivery_note': return language === 'fr' ? 'Créer Bon de Livraison' : 'Create Delivery Note';
      case 'invoice': return language === 'fr' ? 'Créer Facture' : 'Create Invoice';
      case 'estimate': return language === 'fr' ? 'Créer Devis' : 'Create Estimate';
      case 'credit_note': return language === 'fr' ? 'Créer Avoir' : 'Create Credit Note';
      case 'statement': return language === 'fr' ? 'Créer Relevé' : 'Create Statement';
      default: return t('createSale');
    }
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0 }],
    });
  };

  const handleRemoveItem = (id: string) => {
    if (formData.items.length > 1) {
      setFormData({
        ...formData,
        items: formData.items.filter(item => item.id !== id),
      });
    }
  };

  const handleItemChange = (id: string, field: keyof InvoiceItem, value: string | number) => {
    setFormData({
      ...formData,
      items: formData.items.map(item =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    });
  };

  const handleProductSelect = (itemId: string, productId: string) => {
    const product = warehouseProducts.find(p => p.id === productId);
    if (product) {
      setFormData({
        ...formData,
        items: formData.items.map(item =>
          item.id === itemId
            ? { ...item, productId: product.id, description: product.name, unitPrice: product.unitPrice }
            : item
        ),
      });
    }
  };

  const generateSaleNumber = (type: SalesType) => {
    // Format: prefixmonthyear/0001 (e.g., BL1225/0001, FC1225/0001, DEV1225/0001)
    // The sequence resets to 0001 each month automatically
    // Example: BL1225/0030 (last doc in Dec 2025) -> BL0126/0001 (first doc in Jan 2026)
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear()).slice(-2); // Last 2 digits of year
    const monthYear = `${month}${year}`;

    const prefix = type === 'delivery_note' ? 'BL' :
      type === 'invoice' ? 'FC' :
        type === 'estimate' ? 'DEV' :
          type === 'credit_note' ? 'AVR' : 'REV';

    // Count documents for this type, month and year only (resets each month)
    const currentMonthDocuments = sales.filter(s => {
      if (s.type !== type) return false;
      const docDate = new Date(s.date);
      return docDate.getMonth() + 1 === now.getMonth() + 1 &&
        docDate.getFullYear() === now.getFullYear();
    });
    const count = currentMonthDocuments.length + 1;

    return `${prefix}${monthYear}/${String(count).padStart(4, '0')}`;
  };

  const handleSubmit = () => {
    const { subtotal, vatAmount, total } = calculateTotals(formData.items);

    if (selectedSale) {
      // Update existing
      const updated: Sale = {
        ...selectedSale,
        name: formData.name,
        clientId: formData.clientId,
        date: formData.date,
        dueDate: formData.dueDate,
        items: formData.items,
        subtotal,
        vatAmount,
        total,
      };
      setSales(sales.map(s => s.id === selectedSale.id ? updated : s));
      toast.success(language === 'fr' ? 'Document mis à jour' : 'Document updated');
    } else {
      // Create new
      const newSale: Sale = {
        id: crypto.randomUUID(),
        number: generateSaleNumber(selectedType),
        name: formData.name,
        type: selectedType,
        clientId: formData.clientId,
        date: formData.date,
        dueDate: formData.dueDate,
        items: formData.items,
        subtotal,
        vatRate: settings.vatRate,
        vatAmount,
        total,
        status: 'pending',
      };
      setSales([...sales, newSale]);
      toast.success(language === 'fr' ? 'Document créé avec succès' : 'Document created successfully');
    }

    setIsModalOpen(false);
    setSelectedSale(null);
    setIsViewMode(false);
  };

  const handleDelete = (id: string) => {
    setDeleteSaleId(id);
  };

  const handleDeleteConfirm = () => {
    if (deleteSaleId) {
      setSales(sales.filter(s => s.id !== deleteSaleId));
      toast.success(language === 'fr' ? 'Document supprimé' : 'Document deleted');
      setDeleteSaleId(null);
    }
  };

  const handlePrint = (sale: Sale) => {
    setSelectedSale(sale);
    setIsPrintModalOpen(true);
  };

  const handleStatusChange = (sale: Sale, newStatus: 'paid' | 'pending' | 'overdue') => {
    setSales(sales.map(s =>
      s.id === sale.id ? { ...s, status: newStatus } : s
    ));
    toast.success(language === 'fr' ? 'Statut mis à jour' : 'Status updated');
  };

  const getStatusStyle = (status: Sale['status']) => {
    switch (status) {
      case 'paid': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'pending': return 'bg-warning/10 text-warning border-warning/20';
      case 'overdue': return 'bg-destructive/10 text-destructive border-destructive/20';
    }
  };

  const { subtotal, vatAmount, total } = calculateTotals(formData.items);

  // Calculate summary stats
  const totalRevenue = filteredSales.reduce((sum, s) => sum + s.total, 0);
  const paidSales = filteredSales.filter(s => s.status === 'paid');
  const pendingSales = filteredSales.filter(s => s.status === 'pending');
  const paidAmount = paidSales.reduce((sum, s) => sum + s.total, 0);
  const pendingAmount = pendingSales.reduce((sum, s) => sum + s.total, 0);
  const overdueAmount = filteredSales.filter(s => s.status === 'overdue').reduce((sum, s) => sum + s.total, 0);

  // Statement-specific stats (only invoices with filtering)
  const statementInvoices = sales.filter(sale => {
    if (sale.type !== 'invoice') return false;
    const client = clients.find(c => c.id === sale.clientId);
    const searchMatch = search === '' || sale.number.toLowerCase().includes(search.toLowerCase()) ||
      (client?.companyName?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const statusMatch = statusFilter === 'all' || sale.status === statusFilter;
    if (!startDate && !endDate) return searchMatch && statusMatch;
    const saleDate = new Date(sale.date);
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    return searchMatch && statusMatch && saleDate >= start && saleDate <= end;
  });
  const statementTotalAmount = statementInvoices.reduce((sum, s) => sum + s.total, 0);
  const statementPaidAmount = statementInvoices.filter(s => s.status === 'paid').reduce((sum, s) => sum + s.total, 0);
  const statementPendingAmount = statementInvoices.filter(s => s.status === 'pending').reduce((sum, s) => sum + s.total, 0);
  const statementOverdueAmount = statementInvoices.filter(s => s.status === 'overdue').reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
              <DollarSign className="h-7 w-7 text-primary" />
            </div>
            {getPageTitle()}
          </h1>
          <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary/40 animate-pulse" />
            {filteredSales.length} {getPageTitle().toLowerCase()} {language === 'fr' ? 'au total' : 'in total'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-muted transition-all duration-300 shadow-sm flex items-center gap-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/5 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                  <Download className="h-4 w-4 text-primary" />
                </div>
                <span className="font-bold text-sm tracking-tight">{language === 'fr' ? 'Exporter' : 'Export'}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48 rounded-2xl border-border bg-card shadow-2xl p-2" align="end">
              <DropdownMenuItem onClick={exportToPDF} className="rounded-xl px-4 py-3 cursor-pointer hover:bg-primary/5 transition-colors flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
                  <FileText className="h-4 w-4 text-red-600" />
                </div>
                <span className="font-bold text-xs">PDF</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportToExcel} className="rounded-xl px-4 py-3 cursor-pointer hover:bg-primary/5 transition-colors flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                  <FileCheck className="h-4 w-4 text-emerald-600" />
                </div>
                <span className="font-bold text-xs">EXCEL</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportToCSV} className="rounded-xl px-4 py-3 cursor-pointer hover:bg-primary/5 transition-colors flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <Receipt className="h-4 w-4 text-blue-600" />
                </div>
                <span className="font-bold text-xs">CSV</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {permissions?.canAccessInvoicing && (
            <Button
              onClick={handleOpenModal}
              className="h-12 px-8 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3"
            >
              <Plus className="h-5 w-5 stroke-[3]" />
              {getCreateButtonLabel()}
            </Button>
          )}
        </div>
      </div>

      {/* Stats Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {selectedType === 'statement' ? (
          // Statement-specific stats
          [
            { title: language === 'fr' ? 'Total Factures' : 'Total Invoices', value: formatCurrency(statementTotalAmount), icon: Receipt, color: 'primary' },
            { title: language === 'fr' ? 'Montant Encaissé' : 'Paid Amount', value: formatCurrency(statementPaidAmount), icon: CheckCircle2, color: 'emerald' },
            { title: language === 'fr' ? 'En Attente' : 'Pending Amount', value: formatCurrency(statementPendingAmount), icon: Clock, color: 'amber' },
            { title: language === 'fr' ? 'En Retard' : 'Overdue Amount', value: formatCurrency(statementOverdueAmount), icon: AlertCircle, color: 'rose' },
          ].map((stat, i) => (
            <div key={i} className="group glass-panel rounded-3xl p-6 border border-border bg-card shadow-xl hover:border-primary/30 transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner border transition-transform group-hover:scale-110",
                  stat.color === 'primary' ? 'bg-primary/10 text-primary border-primary/20' :
                    stat.color === 'emerald' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                      stat.color === 'amber' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                        stat.color === 'rose' ? 'bg-rose-500/10 text-rose-600 border-rose-500/20' :
                          'bg-blue-500/10 text-blue-600 border-blue-500/20'
                )}>
                  <stat.icon className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{stat.title}</p>
                  <p className="text-xl font-bold text-foreground tracking-tight">{stat.value}</p>
                </div>
              </div>
            </div>
          ))
        ) : (
          // Regular stats for other tabs
          [
            { title: language === 'fr' ? 'Chiffre d\'Affaires' : 'Total Revenue', value: formatCurrency(totalRevenue), icon: DollarSign, color: 'primary' },
            { title: language === 'fr' ? 'Total Encaissé' : 'Total Paid', value: formatCurrency(paidAmount), icon: CheckCircle2, color: 'emerald' },
            { title: language === 'fr' ? 'En Attente' : 'Pending Amount', value: formatCurrency(pendingAmount), icon: Clock, color: 'amber' },
            { title: language === 'fr' ? 'Ventes' : 'Sales', value: filteredSales.length.toString(), icon: DollarSign, color: 'blue' },
          ].map((stat, i) => (
            <div key={i} className="group glass-panel rounded-3xl p-6 border border-border bg-card shadow-xl hover:border-primary/30 transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner border transition-transform group-hover:scale-110",
                  stat.color === 'primary' ? 'bg-primary/10 text-primary border-primary/20' :
                    stat.color === 'emerald' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                      stat.color === 'amber' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                        'bg-blue-500/10 text-blue-600 border-blue-500/20'
                )}>
                  <stat.icon className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{stat.title}</p>
                  <p className="text-xl font-bold text-foreground tracking-tight">{stat.value}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Sales Table */}
      <div className="glass-panel rounded-[2rem] border border-border bg-card shadow-2xl overflow-hidden relative group mt-12">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-30" />

        <Tabs value={selectedType} onValueChange={(value) => setSelectedType(value as SalesType)} className="w-full">
          <div className="p-8 border-b border-border bg-muted/20 px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4 shrink-0">
              <TabsList className="bg-muted/50 p-1.5 rounded-2xl border border-border h-14">
                {[
                  { value: 'delivery_note', label: language === 'fr' ? 'Bon de Livraison' : 'Delivery Note', icon: Truck },
                  { value: 'invoice', label: language === 'fr' ? 'Facture' : 'Invoice', icon: FileText },
                  { value: 'estimate', label: language === 'fr' ? 'Devis' : 'Estimate', icon: FileCheck },
                  { value: 'credit_note', label: language === 'fr' ? 'Avoir' : 'Credit Note', icon: ArrowDown },
                  { value: 'statement', label: language === 'fr' ? 'Relevé' : 'Statement', icon: Receipt },
                ].map((tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="rounded-xl px-6 lg:px-8 h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-lg font-bold transition-all duration-300 flex items-center gap-2 text-sm"
                  >
                    <tab.icon className="h-4 w-4 shrink-0" />
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="flex items-center gap-3 flex-wrap lg:flex-nowrap min-w-0">
              <div className="relative w-full lg:w-auto lg:min-w-[250px] lg:max-w-[350px] group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors shrink-0" />
                <Input
                  placeholder={t('search')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-12 pl-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 font-medium transition-all w-full"
                />
              </div>

              {/* Date Range Picker */}
              <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-12 px-5 lg:px-6 rounded-2xl border-border bg-card hover:bg-primary/5 hover:text-primary transition-all duration-300 shadow-sm whitespace-nowrap shrink-0"
                  >
                    <CalendarDays className="h-4 w-4 mr-2 shrink-0" />
                    <span className="text-sm font-bold">{formatDateRange()}</span>
                    {(startDate || endDate) && (
                      <span className="ml-2 w-2 h-2 rounded-full bg-primary shrink-0" />
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[320px] p-6 rounded-3xl border-border bg-card shadow-2xl animate-in zoom-in-95 duration-200" align="end">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Filter className="h-4 w-4 text-primary" />
                      <h4 className="font-bold text-foreground tracking-tight">{language === 'fr' ? 'Filtrer par date' : 'Filter by date'}</h4>
                    </div>
                    <div className="grid gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'Début' : 'Start'}</Label>
                        <Input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="h-11 rounded-xl bg-muted/50 border-border focus:ring-primary/20"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'Fin' : 'End'}</Label>
                        <Input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="h-11 rounded-xl bg-muted/50 border-border focus:ring-primary/20"
                        />
                      </div>
                    </div>
                    <div className="pt-2 flex gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setStartDate('');
                          setEndDate('');
                          setIsDatePickerOpen(false);
                        }}
                        className="flex-1 rounded-xl text-xs font-bold"
                      >
                        {language === 'fr' ? 'Réinitialiser' : 'Reset'}
                      </Button>
                      <Button
                        onClick={() => setIsDatePickerOpen(false)}
                        className="flex-1 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                      >
                        {language === 'fr' ? 'Appliquer' : 'Apply'}
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {permissions?.canAccessInvoicing && (
                <Button
                  variant="outline"
                  onClick={handleOpenModal}
                  className="h-12 px-5 lg:px-6 rounded-2xl border-border bg-card hover:bg-primary/5 hover:text-primary transition-all duration-300 shadow-sm flex items-center gap-2 lg:gap-3 group whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 text-primary group-hover:scale-110 transition-transform shrink-0" />
                  <span className="font-bold text-sm tracking-tight">{getCreateButtonLabel()}</span>
                </Button>
              )}
            </div>
          </div>

          {selectedType === 'statement' ? (
            <TabsContent value="statement" className="m-0 border-none outline-none">
              {/* Statement-specific filters */}
              <div className="px-8 py-6 border-b border-border bg-muted/10 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">{language === 'fr' ? 'Statut de paiement:' : 'Payment Status:'}</span>
                </div>
                <div className="flex gap-2">
                  {[
                    { value: 'all', label: language === 'fr' ? 'Tous' : 'All' },
                    { value: 'paid', label: language === 'fr' ? 'Payé' : 'Paid' },
                    { value: 'pending', label: language === 'fr' ? 'En attente' : 'Pending' },
                    { value: 'overdue', label: language === 'fr' ? 'En retard' : 'Overdue' },
                  ].map((status) => (
                    <Button
                      key={status.value}
                      variant={statusFilter === status.value ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatusFilter(status.value as 'all' | 'paid' | 'pending' | 'overdue')}
                      className={cn(
                        "h-9 px-4 rounded-xl text-xs font-bold transition-all duration-300",
                        statusFilter === status.value
                          ? "bg-primary text-primary-foreground shadow-lg"
                          : "hover:bg-primary/10"
                      )}
                    >
                      {status.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Invoice Tracking Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/10">
                      <th className="px-8 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Facture' : 'Invoice'}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('client')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Date Facture' : 'Invoice Date'}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Date Échéance' : 'Due Date'}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('total')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Statut Paiement' : 'Payment Status'}</th>
                      <th className="px-8 py-5 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {statementInvoices.map((sale) => {
                      const client = clients.find(c => c.id === sale.clientId);
                      const daysOverdue = sale.status === 'overdue' || sale.status === 'pending' ? getDaysOverdue(sale.dueDate) : 0;
                      return (
                        <tr key={sale.id} className="group hover:bg-primary/[0.02] transition-colors duration-300">
                          <td className="px-8 py-5">
                            <div>
                              <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{sale.number}</p>
                              {sale.name && <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{sale.name}</p>}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                                {client?.logo ? (
                                  <img src={client.logo} alt="" className="w-6 h-6 object-contain" />
                                ) : (
                                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{client?.companyName || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground font-medium">{client?.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <p className="text-sm font-bold text-foreground tracking-tight">{new Date(sale.date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-sm font-bold text-foreground tracking-tight">{new Date(sale.dueDate).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                              {daysOverdue > 0 && (
                                <div className="flex items-center gap-1 mt-1">
                                  <AlertCircle className="h-3 w-3 text-rose-500" />
                                  <p className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">
                                    {daysOverdue} {language === 'fr' ? 'jours de retard' : 'days overdue'}
                                  </p>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-base font-bold text-foreground tracking-tight">{formatCurrency(sale.total)}</p>
                              <p className="text-[10px] text-muted-foreground font-bold tracking-wider mt-0.5">{t('tax')}: {formatCurrency(sale.vatAmount)}</p>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  className={cn(
                                    "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all duration-300",
                                    getStatusStyle(sale.status)
                                  )}
                                >
                                  {t(sale.status)}
                                  <ChevronDown className="h-3 w-3 ml-2 opacity-50" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start" className="w-40 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                <DropdownMenuItem onClick={() => handleStatusChange(sale, 'paid')} className="rounded-xl p-3 focus:bg-emerald-500/10 cursor-pointer">
                                  <CheckCircle2 className="h-4 w-4 mr-3 text-emerald-500" />
                                  <span className="font-bold text-xs tracking-tight text-emerald-600">{t('paid')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleStatusChange(sale, 'pending')} className="rounded-xl p-3 focus:bg-amber-500/10 cursor-pointer">
                                  <Clock className="h-4 w-4 mr-3 text-amber-500" />
                                  <span className="font-bold text-xs tracking-tight text-amber-600">{t('pending')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleStatusChange(sale, 'overdue')} className="rounded-xl p-3 focus:bg-rose-500/10 cursor-pointer">
                                  <AlertCircle className="h-4 w-4 mr-3 text-rose-500" />
                                  <span className="font-bold text-xs tracking-tight text-rose-600">{t('overdue')}</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                          <td className="px-8 py-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setSelectedSale(sale);
                                  setIsViewMode(true);
                                  setFormData({
                                    name: sale.name || '',
                                    clientId: sale.clientId,
                                    date: sale.date,
                                    dueDate: sale.dueDate,
                                    items: sale.items,
                                  });
                                  setIsModalOpen(true);
                                }}
                                className="w-10 h-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-300"
                              >
                                <Eye className="h-5 w-5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handlePrint(sale)}
                                className="w-10 h-10 rounded-xl hover:bg-accent/10 hover:text-accent transition-all duration-300"
                              >
                                <Printer className="h-5 w-5" />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="w-10 h-10 rounded-xl hover:bg-muted transition-all duration-300">
                                    <MoreHorizontal className="h-5 w-5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedSale(sale);
                                      setIsViewMode(false);
                                      setFormData({
                                        name: sale.name || '',
                                        clientId: sale.clientId,
                                        date: sale.date,
                                        dueDate: sale.dueDate,
                                        items: sale.items,
                                      });
                                      setIsModalOpen(true);
                                    }}
                                    className="rounded-xl p-3 focus:bg-primary/5 cursor-pointer text-primary"
                                  >
                                    <Eye className="h-4 w-4 mr-3" />
                                    <span className="font-bold text-xs tracking-tight">{language === 'fr' ? 'Modifier' : 'Edit'}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDelete(sale.id)}
                                    className="rounded-xl p-3 focus:bg-rose-500/5 cursor-pointer text-rose-500"
                                  >
                                    <Trash2 className="h-4 w-4 mr-3" />
                                    <span className="font-bold text-xs tracking-tight">{t('delete')}</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {statementInvoices.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-8 py-24 text-center">
                          <div className="flex flex-col items-center gap-4">
                            <div className="w-20 h-20 rounded-[2rem] bg-muted/30 flex items-center justify-center border border-dashed border-border">
                              <Receipt className="h-10 w-10 text-muted-foreground/40" />
                            </div>
                            <p className="text-lg font-bold text-muted-foreground">{language === 'fr' ? 'Aucune facture trouvée' : 'No invoices found'}</p>
                            <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(''); setStartDate(''); setEndDate(''); setStatusFilter('all'); }}>
                              {language === 'fr' ? 'Réinitialiser les filtres' : 'Reset filters'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          ) : (
            <TabsContent value={selectedType} className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/10">
                      <th className="px-8 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('number')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('client')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('date')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('total')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('status')}</th>
                      <th className="px-8 py-5 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {filteredSales.map((sale) => {
                      const client = clients.find(c => c.id === sale.clientId);
                      return (
                        <tr key={sale.id} className="group hover:bg-primary/[0.02] transition-colors duration-300">
                          <td className="px-8 py-5">
                            <div>
                              <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{sale.number}</p>
                              {sale.name && <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{sale.name}</p>}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                                {client?.logo ? (
                                  <img src={client.logo} alt="" className="w-6 h-6 object-contain" />
                                ) : (
                                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{client?.companyName || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground font-medium">{client?.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-sm font-bold text-foreground tracking-tight">{new Date(sale.date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">{t('dueDate')}: {new Date(sale.dueDate).toLocaleDateString()}</p>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-base font-bold text-foreground tracking-tight">{formatCurrency(sale.total)}</p>
                              <p className="text-[10px] text-muted-foreground font-bold tracking-wider mt-0.5">{t('tax')}: {formatCurrency(sale.vatAmount)}</p>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  className={cn(
                                    "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all duration-300",
                                    getStatusStyle(sale.status)
                                  )}
                                >
                                  {t(sale.status)}
                                  <ChevronDown className="h-3 w-3 ml-2 opacity-50" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start" className="w-40 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                <DropdownMenuItem onClick={() => handleStatusChange(sale, 'paid')} className="rounded-xl p-3 focus:bg-emerald-500/10 cursor-pointer">
                                  <CheckCircle2 className="h-4 w-4 mr-3 text-emerald-500" />
                                  <span className="font-bold text-xs tracking-tight text-emerald-600">{t('paid')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleStatusChange(sale, 'pending')} className="rounded-xl p-3 focus:bg-amber-500/10 cursor-pointer">
                                  <Clock className="h-4 w-4 mr-3 text-amber-500" />
                                  <span className="font-bold text-xs tracking-tight text-amber-600">{t('pending')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleStatusChange(sale, 'overdue')} className="rounded-xl p-3 focus:bg-rose-500/10 cursor-pointer">
                                  <AlertCircle className="h-4 w-4 mr-3 text-rose-500" />
                                  <span className="font-bold text-xs tracking-tight text-rose-600">{t('overdue')}</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                          <td className="px-8 py-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setSelectedSale(sale);
                                  setIsViewMode(true);
                                  setFormData({
                                    name: sale.name || '',
                                    clientId: sale.clientId,
                                    date: sale.date,
                                    dueDate: sale.dueDate,
                                    items: sale.items,
                                  });
                                  setIsModalOpen(true);
                                }}
                                className="w-10 h-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-300"
                              >
                                <Eye className="h-5 w-5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handlePrint(sale)}
                                className="w-10 h-10 rounded-xl hover:bg-accent/10 hover:text-accent transition-all duration-300"
                              >
                                <Printer className="h-5 w-5" />
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="w-10 h-10 rounded-xl hover:bg-muted transition-all duration-300">
                                    <MoreHorizontal className="h-5 w-5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedSale(sale);
                                      setIsViewMode(false);
                                      setFormData({
                                        name: sale.name || '',
                                        clientId: sale.clientId,
                                        date: sale.date,
                                        dueDate: sale.dueDate,
                                        items: sale.items,
                                      });
                                      setIsModalOpen(true);
                                    }}
                                    className="rounded-xl p-3 focus:bg-primary/5 cursor-pointer text-primary"
                                  >
                                    <Eye className="h-4 w-4 mr-3" />
                                    <span className="font-bold text-xs tracking-tight">{language === 'fr' ? 'Modifier' : 'Edit'}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDelete(sale.id)}
                                    className="rounded-xl p-3 focus:bg-rose-500/5 cursor-pointer text-rose-500"
                                  >
                                    <Trash2 className="h-4 w-4 mr-3" />
                                    <span className="font-bold text-xs tracking-tight">{t('delete')}</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredSales.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-8 py-24 text-center">
                          <div className="flex flex-col items-center gap-4">
                            <div className="w-20 h-20 rounded-[2rem] bg-muted/30 flex items-center justify-center border border-dashed border-border">
                              <DollarSign className="h-10 w-10 text-muted-foreground/40" />
                            </div>
                            <p className="text-lg font-bold text-muted-foreground">{language === 'fr' ? 'Aucun document trouvé' : 'No documents found'}</p>
                            <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(''); setStartDate(''); setEndDate(''); }}>
                              {language === 'fr' ? 'Réinitialiser les filtres' : 'Reset filters'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Create/Edit Sale Modal */}
      <Dialog open={isModalOpen} onOpenChange={(open) => {
        setIsModalOpen(open);
        if (!open) {
          setIsViewMode(false);
          setSelectedSale(null);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[95vh] flex flex-col bg-card text-foreground border-border shadow-2xl rounded-[2rem] p-0 overflow-hidden">
          <div className="p-8 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
            <div>
              <DialogTitle className="text-xl font-bold tracking-tight">
                {isViewMode
                  ? (language === 'fr' ? `Détails ${getPageTitle().toLowerCase()}` : `${getPageTitle()} Details`)
                  : selectedSale
                    ? (language === 'fr' ? `Modifier ${getPageTitle().toLowerCase()}` : `Edit ${getPageTitle()}`)
                    : getCreateButtonLabel()}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1 font-medium">
                {isViewMode
                  ? (language === 'fr' ? `Consultation du document` : 'View document details')
                  : (language === 'fr' ? 'Informations détaillées du document' : 'Document details and settings')}
              </p>
            </div>
            <div className="flex gap-3">
              {isViewMode ? (
                <>
                  <Button variant="ghost" onClick={() => setIsViewMode(false)} className="rounded-xl font-bold h-11 px-6">
                    {language === 'fr' ? 'Modifier' : 'Edit'}
                  </Button>
                  <Button variant="ghost" onClick={() => {
                    setIsModalOpen(false);
                    setIsViewMode(false);
                    setSelectedSale(null);
                  }} className="rounded-xl font-bold h-11 px-6">
                    {t('close')}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => {
                    setIsModalOpen(false);
                    setIsViewMode(false);
                    setSelectedSale(null);
                  }} className="rounded-xl font-bold h-11 px-6">{t('cancel')}</Button>
                  <Button onClick={handleSubmit} className="rounded-xl bg-primary text-primary-foreground font-bold h-11 px-8 shadow-lg shadow-primary/20" disabled={!formData.clientId}>{t('save')}</Button>
                </>
              )}
            </div>
          </div>

          <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('documentName')}</Label>
              <Input
                placeholder={language === 'fr' ? 'Ex: Vente Matériel, Commande Client...' : 'Ex: Material Sale, Client Order...'}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                disabled={isViewMode}
                className="h-12 rounded-xl bg-muted/50 border-border focus:ring-primary/20"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'Entrepôt' : 'Warehouse'}</Label>
              <Select value={selectedWarehouse} onValueChange={(value: WarehouseType) => setSelectedWarehouse(value)} disabled={isViewMode}>
                <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-border bg-card shadow-2xl">
                  {warehouses.map((warehouse) => (
                    <SelectItem key={warehouse.id} value={warehouse.id}>
                      {warehouse.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('client')}</Label>
                <Select value={formData.clientId} onValueChange={(value) => setFormData({ ...formData, clientId: value })} disabled={isViewMode}>
                  <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-border">
                    <SelectValue placeholder={t('client')} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-border bg-card shadow-2xl">
                    {clients.map(client => (
                      <SelectItem key={client.id} value={client.id} className="rounded-lg">{client.companyName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('date')}</Label>
                  <Input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    disabled={isViewMode}
                    className="h-12 rounded-xl bg-muted/50 border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('dueDate')}</Label>
                  <Input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    disabled={isViewMode}
                    className="h-12 rounded-xl bg-muted/50 border-border"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('products')}</Label>
              {formData.items.map((item) => (
                <div key={item.id} className="grid grid-cols-12 gap-3 items-end p-4 bg-muted/20 rounded-2xl border border-border/50 group relative">
                  <div className="col-span-12 md:col-span-3 space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('product')}</Label>
                    <Select
                      value={item.productId || ''}
                      onValueChange={(value) => handleProductSelect(item.id, value)}
                      disabled={isViewMode}
                    >
                      <SelectTrigger className="h-10 rounded-lg bg-card border-border">
                        <SelectValue placeholder={language === 'fr' ? 'Sélectionner un produit' : 'Select a product'} />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-border bg-card shadow-xl max-h-[300px]">
                        {warehouseProducts.filter(p => p.warehouse === selectedWarehouse).map(product => (
                          <SelectItem key={product.id} value={product.id} className="rounded-lg">
                            <div className="flex items-center justify-between w-full">
                              <span className="font-medium">{product.name}</span>
                              <span className="text-xs text-muted-foreground ml-2">({product.sku}) - Qty: {product.quantity}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-12 md:col-span-4 space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Description</Label>
                    <Input
                      placeholder={t('description')}
                      value={item.description}
                      onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                      disabled={isViewMode}
                      className="h-10 rounded-lg bg-card border-border"
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2 space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Qty</Label>
                    <Input
                      type="number"
                      placeholder="0"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(item.id, 'quantity', parseInt(e.target.value) || 0)}
                      disabled={isViewMode}
                      className="h-10 rounded-lg bg-card border-border"
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2 space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Price</Label>
                    <Input
                      type="number"
                      placeholder="0.00"
                      value={item.unitPrice}
                      onChange={(e) => handleItemChange(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                      disabled={isViewMode}
                      className="h-10 rounded-lg bg-card border-border"
                    />
                  </div>
                  {!isViewMode && (
                    <div className="col-span-12 md:col-span-1 flex justify-end md:justify-end pb-1">
                      <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(item.id)} disabled={formData.items.length === 1} className="h-10 w-10 rounded-lg text-destructive/70 hover:text-destructive hover:bg-destructive/10">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {!isViewMode && (
                <Button variant="outline" size="sm" onClick={handleAddItem} className="h-12 border-border text-foreground hover:bg-muted w-full border-dashed rounded-xl font-bold">
                  <Plus className="h-4 w-4 mr-2" />
                  {t('addItem')}
                </Button>
              )}
            </div>

            <div className="bg-primary/5 rounded-2xl p-6 border border-primary/10 space-y-3 mt-6">
              <div className="flex justify-between text-sm">
                <span className="font-bold text-muted-foreground uppercase tracking-wider">{t('subtotal')}</span>
                <span className="font-bold text-foreground">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-bold text-muted-foreground uppercase tracking-wider">{t('vat')} ({settings.vatRate}%)</span>
                <span className="font-bold text-foreground">{formatCurrency(vatAmount)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold pt-4 border-t border-primary/10">
                <span className="text-foreground tracking-tight">{t('total')}</span>
                <span className="text-primary tracking-tight">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Print Preview Modal */}
      <Dialog open={isPrintModalOpen} onOpenChange={setIsPrintModalOpen}>
        <DialogContent className="max-w-4xl bg-white text-black p-0 overflow-hidden rounded-3xl border-none">
          <div className="bg-muted/30 px-8 py-4 flex items-center justify-between border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Printer className="h-5 w-5 text-primary" />
              <span className="font-bold text-gray-900">{t('print')}</span>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => setIsPrintModalOpen(false)} className="rounded-xl text-black border-gray-200">
                {t('cancel')}
              </Button>
              <Button onClick={() => window.print()} className="rounded-xl bg-primary text-primary-foreground font-bold px-8 shadow-lg shadow-primary/20">
                <Printer className="h-4 w-4 mr-2" />
                {t('print')}
              </Button>
            </div>
          </div>

          <div className="max-h-[80vh] overflow-y-auto p-12 bg-white" id="sale-print">
            {selectedSale && (
              <div className="bg-white">
                {/* Header */}
                <div className="flex justify-between items-start mb-12">
                  <div className="flex items-start gap-4">
                    {settings.logo && (
                      <img
                        src={settings.logo}
                        alt={settings.name}
                        className="w-20 h-20 object-contain"
                      />
                    )}
                    <div>
                      <h1 className="text-3xl font-bold text-primary mb-2">{settings.name}</h1>
                      <div className="space-y-1 text-sm text-gray-500 font-medium">
                        <p>{settings.address}</p>
                        <p>{settings.city}</p>
                        <p>{settings.phone}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="inline-block px-4 py-2 bg-primary/10 rounded-xl mb-4">
                      <h2 className="text-lg font-bold text-primary uppercase">
                        {selectedSale?.type === 'delivery_note' ? (language === 'fr' ? 'BON DE LIVRAISON' : 'DELIVERY NOTE') :
                          selectedSale?.type === 'invoice' ? (language === 'fr' ? 'FACTURE' : 'INVOICE') :
                            selectedSale?.type === 'estimate' ? (language === 'fr' ? 'DEVIS' : 'ESTIMATE') :
                              selectedSale?.type === 'credit_note' ? (language === 'fr' ? 'AVOIR' : 'CREDIT NOTE') :
                                (language === 'fr' ? 'RELEVÉ' : 'STATEMENT')}
                      </h2>
                    </div>
                    <p className="text-lg font-bold text-gray-900 mb-1">{selectedSale?.number || 'N/A'}</p>
                    {selectedSale?.name && <p className="text-sm font-bold text-gray-400 italic mb-2">{selectedSale.name}</p>}
                    <p className="text-sm text-gray-500 font-bold uppercase tracking-wider">Date: {selectedSale?.date ? new Date(selectedSale.date).toLocaleDateString('fr-MA') : 'N/A'}</p>
                  </div>
                </div>

                {/* Client Info Card */}
                <div className="mb-12 grid grid-cols-2 gap-8">
                  <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">{t('client')}</p>
                    {(() => {
                      const client = clients.find(c => c.id === selectedSale?.clientId);
                      return client ? (
                        <div className="space-y-1">
                          <p className="text-lg font-bold text-gray-900">{client.companyName || 'N/A'}</p>
                          <p className="text-sm text-gray-600 font-bold">ICE: {client.ice || 'N/A'}</p>
                          <div className="text-sm text-gray-500 font-medium pt-2">
                            {client.address && <p>{client.address}</p>}
                            {client.city && <p>{client.city}</p>}
                            {client.phone && <p className="pt-1">Tel: {client.phone}</p>}
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500">Client not found</p>
                      );
                    })()}
                  </div>
                  <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col justify-end">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('dueDate')}</span>
                        <span className="font-bold text-gray-900">{selectedSale?.dueDate ? new Date(selectedSale.dueDate).toLocaleDateString('fr-MA') : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('status')}</span>
                        <span className="font-bold text-primary uppercase text-[10px] px-2 py-0.5 bg-primary/10 rounded-md">{selectedSale?.status ? t(selectedSale.status) : 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Table */}
                <div className="mb-12 overflow-hidden rounded-2xl border border-gray-100">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-900 text-white">
                        <th className="text-left py-4 px-6 text-[10px] font-bold uppercase tracking-wider">{t('description')}</th>
                        <th className="text-center py-4 px-6 text-[10px] font-bold uppercase tracking-wider">{t('quantity')}</th>
                        <th className="text-right py-4 px-6 text-[10px] font-bold uppercase tracking-wider">{t('unitPrice')}</th>
                        <th className="text-right py-4 px-6 text-[10px] font-bold uppercase tracking-wider">{t('amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {selectedSale?.items?.map(item => (
                        <tr key={item.id}>
                          <td className="py-4 px-6 text-sm font-bold text-gray-900">{item.description || 'N/A'}</td>
                          <td className="py-4 px-6 text-center text-sm font-medium text-gray-600">{item.quantity || 0}</td>
                          <td className="py-4 px-6 text-right text-sm font-medium text-gray-600">{formatCurrency(item.unitPrice || 0)}</td>
                          <td className="py-4 px-6 text-right text-sm font-bold text-gray-900">{formatCurrency((item.quantity || 0) * (item.unitPrice || 0))}</td>
                        </tr>
                      )) || []}
                    </tbody>
                  </table>
                </div>

                {/* Totals */}
                <div className="flex justify-end mb-12">
                  <div className="w-80 space-y-3">
                    <div className="flex justify-between text-sm px-2">
                      <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('subtotal')}</span>
                      <span className="font-bold text-gray-900">{formatCurrency(selectedSale?.subtotal || 0)}</span>
                    </div>
                    <div className="flex justify-between text-sm px-2">
                      <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('vat')} ({selectedSale?.vatRate || 0}%)</span>
                      <span className="font-bold text-gray-900">{formatCurrency(selectedSale?.vatAmount || 0)}</span>
                    </div>
                    <div className="flex justify-between items-center bg-gray-900 text-white p-4 rounded-xl">
                      <span className="font-bold uppercase tracking-wider text-[10px]">{t('total')}</span>
                      <span className="text-lg font-bold">{formatCurrency(selectedSale?.total || 0)}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Legal Info */}
                <div className="border-t-2 border-gray-900 pt-8 mt-auto">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-[10px] font-bold uppercase tracking-wider text-center mb-4">
                    <div className="space-y-1">
                      <p className="text-gray-400">ICE</p>
                      <p className="text-gray-900">{settings.ice}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-gray-400">IF</p>
                      <p className="text-gray-900">{settings.ifNumber}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-gray-400">RC</p>
                      <p className="text-gray-900">{settings.rcNumber}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-gray-400">CNSS</p>
                      <p className="text-gray-900">{settings.cnssNumber}</p>
                    </div>
                  </div>
                  <div className="text-center text-[10px] font-medium text-gray-600 pt-4 border-t border-gray-200">
                    <p className="font-bold text-gray-900">{settings.name}</p>
                    {settings.address && <p>{settings.address}</p>}
                    {settings.city && <p>{settings.city}</p>}
                    {settings.phone && <p>Tel: {settings.phone}</p>}
                    {settings.email && <p>Email: {settings.email}</p>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteSaleId !== null} onOpenChange={(open) => !open && setDeleteSaleId(null)}>
        <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-destructive">
              {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {language === 'fr'
                ? 'Êtes-vous sûr de vouloir supprimer ce document ? Cette action est irréversible.'
                : 'Are you sure you want to delete this document? This action cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">
              {language === 'fr' ? 'Annuler' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {language === 'fr' ? 'Supprimer' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
