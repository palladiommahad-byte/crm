import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData, Product, StockMovementType, StockMovement } from '@/contexts/DataContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Edit2, Trash2, Package, DollarSign, AlertTriangle, XCircle, TrendingUp, Layers, CheckCircle2, Download, FileSpreadsheet, FileDown, Filter, X, ArrowDownCircle, ArrowUpCircle, RefreshCcw, ChevronDown, Clock } from 'lucide-react';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export const InventoryPage = () => {
  const { t, language } = useLanguage();
  const location = useLocation();
  const { permissions } = useAuth();
  const { products, addProduct, updateProduct, deleteProduct, movements, addStockMovement, loadingProducts } = useData();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  useEffect(() => {
    const state = location.state as { productId?: string } | null;
    if (state?.productId) {
      const product = products.find(p => p.id === state.productId);
      if (product) {
        setEditingProduct(product);
        setFormData({
          name: product.name,
          sku: product.sku,
          category: product.category,
          quantity: product.quantity,
          unitPrice: product.unitPrice,
          purchasePrice: product.purchasePrice,
          alertThreshold: product.alertThreshold,
        });
        setIsModalOpen(true);
        // Clear state to avoid reopening on refresh
        window.history.replaceState({}, document.title);
      }
    }
  }, [location.state, products]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [deleteProductId, setDeleteProductId] = useState<string | null>(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [movementData, setMovementData] = useState<{
    productId: string;
    type: StockMovementType;
    quantity: number;
    reason: string;
  }>({
    productId: '',
    type: 'IN',
    quantity: 1,
    reason: '',
  });
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    quantity: 0,
    unitPrice: 0,
    purchasePrice: 0,
    alertThreshold: 5,
  });

  // Get unique categories (memoized)
  const categories = useMemo(() =>
    Array.from(new Set(products.map(p => p.category))).sort(),
    [products]
  );

  // Filtered products (memoized)
  const filteredProducts = useMemo(() =>
    products.filter(p => {
      // Name/SKU search filter
      const matchesSearch = search === '' ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase());

      // Category filter
      const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;

      return matchesSearch && matchesCategory;
    }),
    [products, search, selectedCategory]
  );

  // Memoized currency formatter
  const formatCurrency = useCallback((amount: number) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD',
      minimumFractionDigits: 0,
    }).format(amount);
  }, []);

  const handleOpenModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        sku: product.sku,
        category: product.category,
        quantity: product.quantity,
        unitPrice: product.unitPrice,
        purchasePrice: product.purchasePrice,
        alertThreshold: product.alertThreshold,
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        sku: '',
        category: '',
        quantity: 0,
        unitPrice: 0,
        purchasePrice: 0,
        alertThreshold: 5,
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = () => {
    if (editingProduct) {
      updateProduct(editingProduct.id, formData);
      toast.success(t('productUpdated'));
    } else {
      addProduct(formData);
      toast.success(t('productAdded'));
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setDeleteProductId(id);
  };

  const handleDeleteConfirm = () => {
    if (deleteProductId) {
      deleteProduct(deleteProductId);
      setSelectedProducts(prev => prev.filter(productId => productId !== deleteProductId));
      toast.success(t('productDeleted'));
      setDeleteProductId(null);
    }
  };

  const toggleProductSelection = useCallback((productId: string) => {
    setSelectedProducts(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedProducts.length === filteredProducts.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(filteredProducts.map(p => p.id));
    }
  }, [selectedProducts.length, filteredProducts]);

  const handleBulkDelete = () => {
    if (selectedProducts.length === 0) return;
    setShowBulkDeleteConfirm(true);
  };

  const handleBulkDeleteConfirm = () => {
    const count = selectedProducts.length;
    selectedProducts.forEach(id => deleteProduct(id));
    setSelectedProducts([]);
    toast.success(language === 'fr'
      ? `${count} produit(s) supprimé(s)`
      : `${count} product(s) deleted`);
    setShowBulkDeleteConfirm(false);
  };

  const handleBulkEdit = () => {
    if (selectedProducts.length === 0) return;

    if (selectedProducts.length === 1) {
      const product = products.find(p => p.id === selectedProducts[0]);
      if (product) {
        handleOpenModal(product);
        setSelectedProducts([]);
      }
    } else {
      toast.info(language === 'fr'
        ? 'Veuillez sélectionner un seul produit pour la modification'
        : 'Please select only one product to edit');
    }
  };

  const handleMovementSubmit = () => {
    if (!movementData.productId || movementData.quantity <= 0) {
      toast.error(language === 'fr' ? 'Choisissez un produit et une quantité' : 'Choose a product and quantity');
      return;
    }

    addStockMovement({
      productId: movementData.productId,
      type: movementData.type,
      quantity: movementData.quantity,
      reason: movementData.reason || undefined,
    });

    toast.success(language === 'fr' ? 'Mouvement enregistré' : 'Movement recorded');
    setIsMovementModalOpen(false);
    setMovementData({
      productId: '',
      type: 'IN',
      quantity: 1,
      reason: '',
    });
  };

  const recentMovements = [...movements].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);

  const movementLabel = (type: StockMovementType) => {
    if (type === 'IN') return language === 'fr' ? 'Entrée' : 'In';
    if (type === 'OUT') return language === 'fr' ? 'Sortie' : 'Out';
    return language === 'fr' ? 'Ajustement' : 'Adjust';
  };

  const exportToCSV = () => {
    const productsToExport = selectedProducts.length > 0
      ? filteredProducts.filter(p => selectedProducts.includes(p.id))
      : filteredProducts;

    const headers = ['Product Name', 'SKU', 'Category', 'Quantity', 'Unit Price', 'Purchase Price', 'Alert Threshold', 'Status'];
    const rows = productsToExport.map(p => {
      const status = getStockStatus(p);
      return [
        p.name,
        p.sku,
        p.category,
        p.quantity.toString(),
        p.unitPrice.toFixed(2),
        p.purchasePrice.toFixed(2),
        p.alertThreshold.toString(),
        status.label
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'fr'
      ? `${productsToExport.length} produit(s) exporté(s)`
      : `${productsToExport.length} product(s) exported`);
  };

  const exportToExcel = () => {
    const productsToExport = selectedProducts.length > 0
      ? filteredProducts.filter(p => selectedProducts.includes(p.id))
      : filteredProducts;

    const headers = ['Product Name', 'SKU', 'Category', 'Quantity', 'Unit Price', 'Purchase Price', 'Alert Threshold', 'Status'];
    const rows = productsToExport.map(p => {
      const status = getStockStatus(p);
      return [
        p.name,
        p.sku,
        p.category,
        p.quantity.toString(),
        p.unitPrice.toFixed(2),
        p.purchasePrice.toFixed(2),
        p.alertThreshold.toString(),
        status.label
      ];
    });

    const csvContent = [
      headers.join('\t'),
      ...rows.map(row => row.join('\t'))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().split('T')[0]}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'fr'
      ? `${productsToExport.length} produit(s) exporté(s)`
      : `${productsToExport.length} product(s) exported`);
  };

  type StockStatus = 'inStock' | 'lowStock' | 'outOfStock';

  const getStockStatus = (product: Product): { status: StockStatus; label: string; className: string } => {
    if (product.quantity === 0) {
      return { status: 'outOfStock', label: t('outOfStock'), className: 'bg-destructive/10 text-destructive border-destructive/20' };
    }
    if (product.quantity <= product.alertThreshold) {
      return { status: 'lowStock', label: t('lowStock'), className: 'bg-warning/10 text-warning border-warning/20' };
    }
    return { status: 'inStock', label: t('inStock'), className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' };
  };

  const handleStatusChange = (product: Product, newStatus: StockStatus) => {
    let newQuantity = product.quantity;

    if (newStatus === 'outOfStock') {
      newQuantity = 0;
    } else if (newStatus === 'lowStock') {
      // If out of stock or above threshold, set to threshold; otherwise keep current
      newQuantity = product.quantity === 0 || product.quantity > product.alertThreshold ? product.alertThreshold : product.quantity;
    } else if (newStatus === 'inStock') {
      // If at or below threshold (including 0), set to threshold + 1; otherwise keep current
      newQuantity = product.quantity <= product.alertThreshold ? product.alertThreshold + 1 : product.quantity;
    }

    updateProduct(product.id, { quantity: newQuantity });
    toast.success(language === 'fr' ? 'Statut mis à jour' : 'Status updated');
  };

  const getStatusStyle = (status: StockStatus) => {
    switch (status) {
      case 'inStock': return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20';
      case 'lowStock': return 'bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500/20';
      case 'outOfStock': return 'bg-rose-500/10 text-rose-600 border-rose-500/20 hover:bg-rose-500/20';
    }
  };

  // Calculate summary stats
  const totalProducts = products.length;
  const availableStockAmount = products.filter(p => p.quantity > 0).reduce((sum, p) => sum + p.quantity, 0);
  const lowStockItems = products.filter(p => p.quantity > 0 && p.quantity <= p.alertThreshold).length;
  const outOfStockItems = products.filter(p => p.quantity === 0).length;

  if (loadingProducts) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">{language === 'fr' ? 'Chargement de l\'inventaire...' : 'Loading inventory...'}</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-8 animate-fade-in pb-12">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
                <Package className="h-7 w-7 text-primary" />
              </div>
              {t('inventory')}
            </h1>
            <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary/40 animate-pulse" />
              {products.length} {t('products').toLowerCase()} {language === 'fr' ? 'en stock' : 'in stock'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant="outline"
              onClick={() => setIsMovementModalOpen(true)}
              className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-muted transition-all duration-300 shadow-sm flex items-center gap-3 group"
            >
              <div className="w-8 h-8 rounded-lg bg-accent/5 flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                <RefreshCcw className="h-4 w-4 text-accent" />
              </div>
              <span className="font-bold text-sm tracking-tight">{language === 'fr' ? 'Mouvement de Stock' : 'Stock Movement'}</span>
            </Button>

            <div className="flex flex-col gap-2">
              <Button
                onClick={() => handleOpenModal()}
                className="h-12 px-8 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3"
              >
                <Plus className="h-5 w-5 stroke-[3]" />
                {t('addProduct')}
              </Button>
            </div>
          </div>
        </div>

        {/* Stats Summary Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { title: language === 'fr' ? 'Valeur du Stock' : 'Inventory Value', value: formatCurrency(products.reduce((sum, p) => sum + (p.quantity * p.purchasePrice), 0)), icon: DollarSign, color: 'primary' },
            { title: language === 'fr' ? 'Total Articles' : 'Total Items', value: products.reduce((sum, p) => sum + p.quantity, 0).toString(), icon: Layers, color: 'emerald' },
            { title: language === 'fr' ? 'Alertes Stock' : 'Low Stock Alerts', value: products.filter(p => p.quantity <= p.alertThreshold).length.toString(), icon: AlertTriangle, color: 'amber' },
            { title: language === 'fr' ? 'Rotation' : 'Turnover', value: '12.5%', icon: TrendingUp, color: 'blue' },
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
          ))}
        </div>

        <div className="glass-panel rounded-[2rem] border border-border bg-card shadow-2xl overflow-hidden relative group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-30" />

          <div className="p-8 border-b border-border bg-muted/20 px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4 flex-1 lg:max-w-md">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  placeholder={t('search')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-12 pl-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 font-medium transition-all"
                />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={() => handleOpenModal()}
                className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-primary/5 hover:text-primary transition-all duration-300 shadow-sm flex items-center gap-3 group whitespace-nowrap"
              >
                <Plus className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                <span className="font-bold text-sm tracking-tight">{t('addProduct')}</span>
              </Button>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="h-12 min-w-[200px] rounded-2xl bg-muted/50 border-border">
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-primary" />
                    <SelectValue placeholder={t('category')} />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-border bg-card shadow-2xl">
                  <SelectItem value="all" className="rounded-lg">{language === 'fr' ? 'Toutes les catégories' : 'All Categories'}</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat} className="rounded-lg">{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedProducts.length > 0 && (
                <div className="flex items-center gap-2 animate-in slide-in-from-right-4 duration-300">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 rounded-2xl hover:bg-primary/10 hover:text-primary transition-all border-primary/20"
                    onClick={handleBulkEdit}
                  >
                    <Edit2 className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 rounded-2xl hover:bg-rose-500/10 hover:text-rose-500 transition-all border-rose-500/20"
                    onClick={handleBulkDelete}
                  >
                    <Trash2 className="h-5 w-5" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/10">
                  <th className="px-8 py-5 text-left">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "w-5 h-5 rounded-md border-2 border-primary/30 flex items-center justify-center cursor-pointer transition-all",
                          selectedProducts.length === filteredProducts.length && filteredProducts.length > 0 ? "bg-primary border-primary" : "hover:border-primary"
                        )}
                        onClick={toggleSelectAll}
                      >
                        {selectedProducts.length === filteredProducts.length && filteredProducts.length > 0 && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground stroke-[4]" />}
                      </div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('product')}</span>
                    </div>
                  </th>
                  <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('category')}</th>
                  <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('quantity')}</th>
                  <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('price')}</th>
                  <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('status')}</th>
                  <th className="px-8 py-5 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="group hover:bg-primary/[0.02] transition-colors duration-300">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-4">
                        <div
                          className={cn(
                            "w-5 h-5 rounded-md border-2 border-primary/30 flex items-center justify-center cursor-pointer transition-all",
                            selectedProducts.includes(product.id) ? "bg-primary border-primary" : "hover:border-primary"
                          )}
                          onClick={() => toggleProductSelection(product.id)}
                        >
                          {selectedProducts.includes(product.id) && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground stroke-[4]" />}
                        </div>
                        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                          <Package className="h-6 w-6 text-primary/60 group-hover:text-primary transition-colors" />
                        </div>
                        <div>
                          <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{product.name}</p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className="px-3 py-1 rounded-lg bg-muted text-[10px] font-bold uppercase tracking-wider text-muted-foreground border border-border/50">
                        {product.category}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex flex-col gap-1">
                        <p className="text-sm font-bold text-foreground tracking-tight">{product.quantity} {t('unit')}</p>
                        <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-1000",
                              product.quantity <= product.alertThreshold ? 'bg-amber-500' : 'bg-emerald-500',
                              product.quantity === 0 && 'bg-rose-500'
                            )}
                            style={{ width: `${Math.min(100, (product.quantity / (product.alertThreshold * 2 || 1)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div>
                        <p className="text-base font-bold text-foreground tracking-tight">{formatCurrency(product.unitPrice)}</p>
                        <p className="text-[10px] text-muted-foreground font-bold tracking-wider mt-0.5">{language === 'fr' ? 'Achat' : 'Purchase'}: {formatCurrency(product.purchasePrice)}</p>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            className={cn(
                              "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all duration-300 flex items-center gap-2",
                              getStatusStyle(getStockStatus(product).status)
                            )}
                          >
                            {getStockStatus(product).label}
                            <ChevronDown className="h-3 w-3 opacity-50" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-40 p-2 rounded-2xl border-border bg-card shadow-2xl">
                          <DropdownMenuItem onClick={() => handleStatusChange(product, 'inStock')} className="rounded-xl p-3 focus:bg-emerald-500/10 cursor-pointer">
                            <CheckCircle2 className="h-4 w-4 mr-3 text-emerald-500" />
                            <span className="font-bold text-xs tracking-tight text-emerald-600">{t('inStock')}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(product, 'lowStock')} className="rounded-xl p-3 focus:bg-amber-500/10 cursor-pointer">
                            <Clock className="h-4 w-4 mr-3 text-amber-500" />
                            <span className="font-bold text-xs tracking-tight text-amber-600">{t('lowStock')}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(product, 'outOfStock')} className="rounded-xl p-3 focus:bg-rose-500/10 cursor-pointer">
                            <XCircle className="h-4 w-4 mr-3 text-rose-500" />
                            <span className="font-bold text-xs tracking-tight text-rose-600">{t('outOfStock')}</span>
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
                            setMovementData({
                              productId: product.id,
                              type: 'IN',
                              quantity: 1,
                              reason: language === 'fr' ? 'Réapprovisionnement rapide' : 'Quick restock',
                            });
                            setIsMovementModalOpen(true);
                          }}
                          className="w-10 h-10 rounded-xl hover:bg-emerald-500/10 hover:text-emerald-600 transition-all duration-300"
                          title={language === 'fr' ? 'Ajouter au stock' : 'Add to stock'}
                        >
                          <Plus className="h-5 w-5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenModal(product)}
                          className="w-10 h-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-300"
                        >
                          <Edit2 className="h-5 w-5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(product.id)}
                          className="w-10 h-10 rounded-xl hover:bg-rose-500/10 hover:text-rose-500 transition-all duration-300"
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-8 py-24 text-center">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-20 h-20 rounded-[2rem] bg-muted/30 flex items-center justify-center border border-dashed border-border shadow-inner">
                          <Package className="h-10 w-10 text-muted-foreground/40" />
                        </div>
                        <p className="text-lg font-bold text-muted-foreground">{language === 'fr' ? 'Aucun produit trouvé' : 'No products found'}</p>
                        <div className="flex items-center gap-3">
                          <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(''); setSelectedCategory('all'); }}>
                            {language === 'fr' ? 'Réinitialiser les filtres' : 'Reset filters'}
                          </Button>
                          <Button className="rounded-xl bg-primary text-primary-foreground font-bold" onClick={() => handleOpenModal()}>
                            <Plus className="h-4 w-4 mr-2" />
                            {t('addProduct')}
                          </Button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Product Modal */}
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-w-2xl max-h-[95vh] flex flex-col bg-card text-foreground border-border shadow-2xl rounded-[2rem] p-0 overflow-hidden">
            <div className="p-8 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <DialogTitle className="text-xl font-bold tracking-tight">{editingProduct ? t('editProduct') : t('addProduct')}</DialogTitle>
                <p className="text-sm text-muted-foreground mt-1 font-medium">{language === 'fr' ? 'Informations détaillées du produit' : 'Product details and inventory settings'}</p>
              </div>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setIsModalOpen(false)} className="rounded-xl font-bold h-11 px-6">{t('cancel')}</Button>
                <Button onClick={handleSubmit} className="rounded-xl bg-primary text-primary-foreground font-bold h-11 px-8 shadow-lg shadow-primary/20">{t('save')}</Button>
              </div>
            </div>

            <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('productName')}</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="h-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 text-lg font-bold"
                      placeholder="Ex: Laptop Dell XPS 15"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">SKU / Code</Label>
                      <Input
                        value={formData.sku}
                        onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                        placeholder="DELL-XPS-001"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('category')}</Label>
                      <Input
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                        placeholder="Ex: Informatique"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('unitPrice')} (Vente)</Label>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="number"
                          value={formData.unitPrice}
                          onChange={(e) => setFormData({ ...formData, unitPrice: parseFloat(e.target.value) || 0 })}
                          className="h-11 pl-11 rounded-xl bg-muted/50 border-border"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('purchasePrice')} (Achat)</Label>
                      <div className="relative">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="number"
                          value={formData.purchasePrice}
                          onChange={(e) => setFormData({ ...formData, purchasePrice: parseFloat(e.target.value) || 0 })}
                          className="h-11 pl-11 rounded-xl bg-muted/50 border-border"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('quantity')} Initiale</Label>
                      <Input
                        type="number"
                        value={formData.quantity}
                        onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 0 })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Alerte Stock</Label>
                      <Input
                        type="number"
                        value={formData.alertThreshold}
                        onChange={(e) => setFormData({ ...formData, alertThreshold: parseInt(e.target.value) || 0 })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Movement Modal */}
        <Dialog open={isMovementModalOpen} onOpenChange={setIsMovementModalOpen}>
          <DialogContent className="max-w-md bg-card border-border text-foreground shadow-2xl rounded-3xl p-0 overflow-hidden">
            <div className="p-8 border-b border-border bg-muted/20">
              <DialogTitle className="text-xl font-bold tracking-tight">{language === 'fr' ? 'Mouvement de Stock' : 'Stock Movement'}</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1 font-medium">{language === 'fr' ? 'Enregistrer une entrée ou sortie manuelle' : 'Record a stock entry or exit manually'}</p>
            </div>
            <div className="p-8 space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('product')}</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-primary hover:text-primary hover:bg-primary/10 text-xs font-bold flex items-center gap-1"
                    onClick={() => {
                      setIsMovementModalOpen(false);
                      handleOpenModal();
                    }}
                  >
                    <Plus className="h-3 w-3" />
                    {language === 'fr' ? 'Nouveau' : 'New'}
                  </Button>
                </div>
                <Select value={movementData.productId} onValueChange={(value) => setMovementData({ ...movementData, productId: value })}>
                  <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-border">
                    <SelectValue placeholder={language === 'fr' ? 'Choisir un produit...' : 'Select product...'} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-border bg-card shadow-2xl">
                    {products.map(p => (
                      <SelectItem key={p.id} value={p.id} className="rounded-lg">{p.name} ({p.quantity} en stock)</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Type</Label>
                  <Select value={movementData.type} onValueChange={(value: StockMovementType) => setMovementData({ ...movementData, type: value })}>
                    <SelectTrigger className={cn(
                      "h-12 rounded-xl bg-muted/50 border-border font-bold",
                      movementData.type === 'IN' ? 'text-emerald-600' : 'text-rose-600'
                    )}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-2xl border-border bg-card shadow-2xl">
                      <SelectItem value="IN" className="text-emerald-600 font-bold">ENTRÉE (+)</SelectItem>
                      <SelectItem value="OUT" className="text-rose-600 font-bold">SORTIE (-)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('quantity')}</Label>
                  <Input
                    type="number"
                    min="1"
                    value={movementData.quantity}
                    onChange={(e) => setMovementData({ ...movementData, quantity: parseInt(e.target.value) || 0 })}
                    className="h-12 rounded-xl bg-muted/50 border-border font-bold text-center"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Raison / Motif</Label>
                <Textarea
                  value={movementData.reason}
                  onChange={(e) => setMovementData({ ...movementData, reason: e.target.value })}
                  className="rounded-xl bg-muted/50 border-border min-h-[100px]"
                  placeholder="Ex: Réception commande, Ajustement inventaire..."
                />
              </div>
            </div>
            <DialogFooter className="p-8 pt-0 gap-3">
              <Button variant="ghost" onClick={() => setIsMovementModalOpen(false)} className="rounded-xl font-bold">{t('cancel')}</Button>
              <Button onClick={handleMovementSubmit} className="rounded-xl bg-primary text-primary-foreground font-bold px-8 shadow-lg shadow-primary/20">{t('save')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Delete Product Confirmation */}
      <AlertDialog open={deleteProductId !== null} onOpenChange={(open) => !open && setDeleteProductId(null)}>
        <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-destructive">
              {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {language === 'fr'
                ? 'Êtes-vous sûr de vouloir supprimer ce produit ? Cette action est irréversible.'
                : 'Are you sure you want to delete this product? This action cannot be undone.'}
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

      {/* Bulk Delete Confirmation */}
      <AlertDialog open={showBulkDeleteConfirm} onOpenChange={setShowBulkDeleteConfirm}>
        <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-destructive">
              {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {language === 'fr'
                ? `Êtes-vous sûr de vouloir supprimer ${selectedProducts.length} produit(s) sélectionné(s) ? Cette action est irréversible.`
                : `Are you sure you want to delete ${selectedProducts.length} selected product(s)? This action cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">
              {language === 'fr' ? 'Annuler' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDeleteConfirm}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {language === 'fr' ? 'Supprimer' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
