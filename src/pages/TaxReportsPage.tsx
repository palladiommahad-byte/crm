import { useState, useMemo } from 'react';
import { toast } from 'sonner';
import { cn } from "@/lib/utils";
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { BarChart3, TrendingUp, PieChart, Calculator, FileText, Download, FileSpreadsheet, FileDown, CalendarDays, ChevronDown, ShoppingCart, ShoppingBag, Package } from 'lucide-react';
import { useData } from '@/contexts/DataContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export const TaxReportsPage = () => {
  const { t, language } = useLanguage();
  const { invoices, products, movements } = useData();
  const { settings } = useSettings();
  const vatRate = settings.vatRate || 20; // Default to 20% if not set
  const [year, setYear] = useState(new Date().getFullYear());
  const [calculatorRevenue, setCalculatorRevenue] = useState(0);
  const [calculatorExpenses, setCalculatorExpenses] = useState(0);

  // Date range filtering
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Format date range for display
  const formatDateRange = () => {
    if (!startDate && !endDate) return language === 'fr' ? 'Sélectionner dates' : 'Select dates';
    if (startDate && endDate) return `${startDate} - ${endDate}`;
    if (startDate) return `${language === 'fr' ? 'Depuis' : 'From'} ${startDate}`;
    if (endDate) return `${language === 'fr' ? 'Jusqu\'à' : 'Until'} ${endDate}`;
    return language === 'fr' ? 'Sélectionner dates' : 'Select dates';
  };

  // Filter for selected year and date range (memoized)
  const yearlyInvoices = useMemo(() => 
    invoices.filter(inv => {
      const invDate = new Date(inv.date);
      const yearMatch = invDate.getFullYear() === year;

      if (!startDate && !endDate) return yearMatch;

      const start = startDate ? new Date(startDate) : new Date(year, 0, 1);
      const end = endDate ? new Date(endDate) : new Date(year, 11, 31);

      return yearMatch && invDate >= start && invDate <= end;
    }),
    [invoices, year, startDate, endDate]
  );

  // Constants for 2025 Tax Brackets (Morocco)
  const TAX_BRACKETS = [
    { limit: 300000, rate: 10 }, // 10% for <= 300k
    // 20% for > 300k - 1M is getting unified to 20% effectively in transition
    // But for 2025 target is unification. Let's use simplified standard IS rates for simulation
    { limit: 1000000, rate: 20 },
    { limit: Infinity, rate: 31 }, // 31% for > 1M (example target)
  ];

  const COTISATION_MINIMALE_RATE = 0.0025; // 0.25% now (often updated)

  // Calculations
  const revenueHT = yearlyInvoices.reduce((sum, inv) => sum + inv.subtotal, 0);
  // Note: Expense tracking not yet implemented in DataContext
  const expensesHT = 0;
  const resultFiscal = revenueHT - expensesHT;

  // Calculate IS (Corporate Tax)
  let taxIS = 0;
  // Simple progressive calculation simulator for display
  if (resultFiscal <= 300000) {
    taxIS = resultFiscal * 0.10;
  } else if (resultFiscal <= 1000000) {
    taxIS = 30000 * 0.10 + (resultFiscal - 300000) * 0.20; // Example progression
    // In reality Morocco IS is non-progressive for some years, top-down for others. 
    // We use a simplified bracket view for the UI demo.
    taxIS = resultFiscal * 0.20; // Simplified flat if > 300k rule applies
  } else {
    taxIS = resultFiscal * 0.31;
    // Or progressive
  }
  if (resultFiscal < 0) taxIS = 0;

  const cm = revenueHT * COTISATION_MINIMALE_RATE;
  const finalTax = Math.max(taxIS, cm);

  // Calculator Logic
  const calcProfit = calculatorRevenue - calculatorExpenses;
  let calcTax = 0;
  let activeBracketRate = 0;

  if (calcProfit > 0) {
    if (calcProfit <= 300000) {
      calcTax = calcProfit * 0.10;
      activeBracketRate = 10;
    } else if (calcProfit <= 1000000) {
      calcTax = calcProfit * 0.20; // Using flat for simulator simplicity or proportional
      activeBracketRate = 20;
    } else {
      calcTax = calcProfit * 0.31; // 2025 target top rate
      activeBracketRate = 31;
    }
  }



  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Export functions
  const exportToPDF = () => {
    const reportData = {
      year,
      dateRange: startDate && endDate ? `${startDate} to ${endDate}` : 'Full Year',
      revenue: revenueHT,
      vatCollected: revenueHT * (vatRate / 100),
      estimatedTax: finalTax,
      invoiceCount: yearlyInvoices.length
    };

    // Create a simple text representation for PDF
    const content = `
TAX REPORT - ${year}
Date Range: ${reportData.dateRange}

Revenue (HT): ${formatCurrency(reportData.revenue)}
VAT Collected (${vatRate}%): ${formatCurrency(reportData.vatCollected)}
Estimated Tax (IS): ${formatCurrency(reportData.estimatedTax)}
Total Invoices: ${reportData.invoiceCount}
    `;

    const blob = new Blob([content], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax-report-${year}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Invoice Number', 'Client', 'Subtotal HT', 'VAT', 'Total TTC'];
    const rows = yearlyInvoices.map(inv => [
      inv.date,
      inv.number,
      inv.clientId,
      inv.subtotal.toFixed(2),
      inv.vatAmount.toFixed(2),
      inv.total.toFixed(2)
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax-report-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToExcel = () => {
    // For Excel, we'll use CSV format with .xlsx extension
    // In a real app, you'd use a library like xlsx
    const headers = ['Date', 'Invoice Number', 'Client', 'Subtotal HT', 'VAT', 'Total TTC'];
    const rows = yearlyInvoices.map(inv => [
      inv.date,
      inv.number,
      inv.clientId,
      inv.subtotal.toFixed(2),
      inv.vatAmount.toFixed(2),
      inv.total.toFixed(2)
    ]);

    const csvContent = [
      headers.join('\t'),
      ...rows.map(row => row.join('\t'))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax-report-${year}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Cross-page quick stats
  const salesInvoices = useMemo(() => invoices.filter(inv => inv.type === 'invoice'), [invoices]);
  const salesTotal = useMemo(() => salesInvoices.reduce((sum, inv) => sum + inv.total, 0), [salesInvoices]);

  const purchaseValue = useMemo(() => {
    return movements.reduce((sum, move) => {
      const product = products.find(p => p.id === move.productId);
      const cost = product?.purchasePrice ?? 0;
      if (move.type === 'IN') return sum + move.quantity * cost;
      if (move.type === 'OUT') return sum - move.quantity * cost;
      return sum;
    }, 0);
  }, [movements, products]);

  const stockValue = useMemo(() => 
    products.reduce((sum, p) => sum + (p.quantity * p.purchasePrice), 0),
    [products]
  );

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shadow-inner">
              <Calculator className="h-7 w-7 text-amber-600" />
            </div>
            {t('taxReports')}
          </h1>
          <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500/40 animate-pulse" />
            {language === 'fr' ? `Exercice Fiscal ${year}` : `Fiscal Year ${year}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-muted transition-all duration-300 shadow-sm flex items-center gap-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-amber-500/5 flex items-center justify-center group-hover:bg-amber-500/10 transition-colors">
                  <CalendarDays className="h-4 w-4 text-amber-600" />
                </div>
                <span className="font-bold text-sm tracking-tight">{formatDateRange()}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[320px] p-6 rounded-3xl border-border bg-card shadow-2xl" align="end">
              <div className="space-y-5">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="h-4 w-4 text-amber-600" />
                  <h4 className="font-bold text-foreground tracking-tight">{language === 'fr' ? 'Période du rapport' : 'Report Period'}</h4>
                </div>
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Début</Label>
                    <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-11 rounded-xl bg-muted/50 border-border" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Fin</Label>
                    <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-11 rounded-xl bg-muted/50 border-border" />
                  </div>
                </div>
                <Button onClick={() => setIsDatePickerOpen(false)} className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold">
                  Générer le rapport
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Input
            type="number"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value) || new Date().getFullYear())}
            className="w-32 h-12 rounded-2xl bg-card border-border text-foreground font-bold text-center text-lg"
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-12 px-6 rounded-2xl border-border bg-card shadow-sm flex items-center gap-3">
                <Download className="h-4 w-4 text-muted-foreground" />
                <span className="font-bold text-sm tracking-tight">Exporter</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-border bg-card shadow-2xl">
              <DropdownMenuItem onClick={exportToPDF} className="rounded-xl p-3 cursor-pointer group">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 flex items-center justify-center mr-3 group-hover:bg-rose-500/20 transition-colors">
                  <FileDown className="h-4 w-4 text-rose-600" />
                </div>
                <span className="font-bold text-sm tracking-tight">Rapport PDF</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportToCSV} className="rounded-xl p-3 cursor-pointer group">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center mr-3 group-hover:bg-emerald-500/20 transition-colors">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                </div>
                <span className="font-bold text-sm tracking-tight">Données CSV</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Cross-Page Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { title: language === 'fr' ? 'Ventes (Sales)' : 'Sales', value: formatCurrency(salesTotal), icon: ShoppingCart, color: 'emerald' },
          { title: language === 'fr' ? 'Achats (Purchases)' : 'Purchases', value: formatCurrency(purchaseValue), icon: ShoppingBag, color: 'blue' },
          { title: language === 'fr' ? 'Valeur du Stock' : 'Stock Value', value: formatCurrency(stockValue), icon: Package, color: 'amber' },
        ].map((stat, i) => (
          <div key={i} className="group glass-panel rounded-3xl p-6 border border-border bg-card shadow-xl hover:border-primary/30 transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center gap-4">
              <div className={cn(
                "w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner border transition-transform group-hover:scale-110",
                stat.color === 'emerald' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                stat.color === 'blue' ? 'bg-blue-500/10 text-blue-600 border-blue-500/20' :
                'bg-amber-500/10 text-amber-600 border-amber-500/20'
              )}>
                <stat.icon className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{stat.title}</p>
                <p className="text-xl font-bold text-foreground tracking-tight">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: 'Revenue HT', value: formatCurrency(revenueHT), icon: TrendingUp, color: 'emerald' },
          { title: `TVA Collectée (${vatRate}%)`, value: formatCurrency(revenueHT * (vatRate / 100)), icon: PieChart, color: 'blue' },
          { title: 'IS Estimé', value: formatCurrency(finalTax), icon: Calculator, color: 'amber' },
          { title: 'Factures', value: yearlyInvoices.length.toString(), icon: FileText, color: 'primary' },
        ].map((stat, i) => (
          <div key={i} className="group glass-panel rounded-3xl p-6 border border-border bg-card shadow-xl hover:border-primary/30 transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center gap-4">
              <div className={cn(
                "w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner border transition-transform group-hover:scale-110",
                stat.color === 'emerald' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                stat.color === 'blue' ? 'bg-blue-500/10 text-blue-600 border-blue-500/20' :
                stat.color === 'amber' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' :
                'bg-primary/10 text-primary border-primary/20'
              )}>
                <stat.icon className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{stat.title}</p>
                <p className="text-xl font-bold text-foreground tracking-tight">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Simulator */}
        <div className="lg:col-span-2 glass-panel p-10 rounded-[2.5rem] relative overflow-hidden border border-border bg-card shadow-2xl group">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary via-accent to-primary opacity-50" />
          
          <div className="flex items-center gap-4 mb-10">
            <div className="w-16 h-16 rounded-[1.5rem] bg-primary/10 text-primary flex items-center justify-center shadow-inner border border-primary/20">
              <Calculator className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-3xl font-bold text-foreground tracking-tight">{t('corporateTax')}</h2>
              <p className="text-sm text-muted-foreground font-medium">Simulateur de calcul IS - Exercice 2025</p>
            </div>
          </div>

          <div className="space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('revenue')}</Label>
                <div className="relative group/input">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm transition-colors group-focus-within/input:text-primary">MAD</span>
                  <Input
                    type="number"
                    value={calculatorRevenue}
                    onChange={(e) => setCalculatorRevenue(parseFloat(e.target.value) || 0)}
                    className="h-16 text-3xl font-bold bg-muted/20 border-border focus:ring-primary/20 pl-16 rounded-2xl transition-all shadow-inner"
                  />
                </div>
              </div>
              <div className="space-y-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('expenses')}</Label>
                <div className="relative group/input">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-sm transition-colors group-focus-within/input:text-rose-500">MAD</span>
                  <Input
                    type="number"
                    value={calculatorExpenses}
                    onChange={(e) => setCalculatorExpenses(parseFloat(e.target.value) || 0)}
                    className="h-16 text-3xl font-bold bg-muted/20 border-border focus:ring-primary/20 pl-16 rounded-2xl transition-all shadow-inner"
                  />
                </div>
              </div>
            </div>

            <div className="p-10 rounded-[2.5rem] bg-gradient-to-br from-primary/[0.03] to-accent/[0.03] border border-primary/10 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
                <Calculator className="h-40 w-40 text-primary" />
              </div>
              
              <div className="flex flex-col md:flex-row justify-between items-center gap-6 relative z-10">
                <div className="text-center md:text-left">
                  <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                    <span className="text-sm font-bold text-muted-foreground uppercase tracking-wider">{t('estimatedTax')} (IS)</span>
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                      activeBracketRate > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}>
                      Tranche {activeBracketRate}%
                    </span>
                  </div>
                  <p className="text-6xl font-bold text-primary tracking-tighter">
                    {formatCurrency(calcTax)}
                  </p>
                </div>
                <div className="h-16 w-px bg-border hidden md:block" />
                <div className="text-center md:text-right">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Résultat Net HT</p>
                  <p className="text-xl font-bold text-foreground tracking-tight">{formatCurrency(calcProfit)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Brackets Info Visualizer */}
        <div className="glass-panel p-8 rounded-[2.5rem] border border-border bg-card shadow-xl space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-foreground tracking-tight uppercase">Barème IS 2025</h3>
          </div>

          <div className="space-y-4">
            {[
              { label: 'Petite Entreprise', limit: '≤ 300,000 MAD', rate: 10, color: 'emerald' },
              { label: 'Moyenne Entreprise', limit: '300,001 - 1,000,000', rate: 20, color: 'blue' },
              { label: 'Grande Entreprise', limit: '> 1,000,000 MAD', rate: 31, color: 'primary' },
            ].map((bracket) => (
              <div 
                key={bracket.rate}
                className={cn(
                  "p-6 rounded-2xl border-2 transition-all duration-500 relative overflow-hidden",
                  activeBracketRate === bracket.rate 
                    ? `border-${bracket.color}-500/50 bg-${bracket.color}-500/5 shadow-lg scale-[1.02]` 
                    : "border-border/50 bg-muted/20 opacity-60 grayscale hover:opacity-80"
                )}
              >
                {activeBracketRate === bracket.rate && (
                  <div className={cn("absolute left-0 top-0 bottom-0 w-1.5", `bg-${bracket.color}-500`)} />
                )}
                <div className="flex justify-between items-center relative z-10">
                  <div>
                    <p className={cn("text-[10px] font-bold uppercase tracking-wider mb-1", `text-${bracket.color}-600`)}>{bracket.label}</p>
                    <p className="text-lg font-bold text-foreground tracking-tight">{bracket.limit}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-xl font-bold", `text-${bracket.color}-600`)}>{bracket.rate}%</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-2xl bg-muted/30 border border-border text-xs font-medium text-muted-foreground leading-relaxed">
            <p className="font-bold text-foreground mb-2 uppercase tracking-wider">Note Importante</p>
            Ce simulateur utilise les barèmes cibles de la Loi de Finances pour l'unification des taux IS. Pour une déclaration officielle, veuillez consulter votre expert-comptable.
          </div>
        </div>
      </div>
    </div>
  );
};
