import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Package, Search, Plus, CalendarDays, ChevronDown, Filter, TrendingUp, TrendingDown, ArrowUpDown, Eye, Warehouse, FolderPlus, ChevronRight, ChevronDown as ChevronDownIcon, Trash2, DollarSign, Edit, CheckSquare, Square, Copy, CheckCircle2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Label } from '@/components/ui/label';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

import { useData, WarehouseCategory, WarehouseProduct, WarehouseType } from '@/contexts/DataContext';

export const StockTrackingPage = () => {
  const { t, language } = useLanguage();
  const { permissions } = useAuth();
  const {
    warehouseProducts, warehouseCategories,
    addWarehouseProduct, updateWarehouseProduct, deleteWarehouseProduct,
    addWarehouseCategory, deleteWarehouseCategory,
    warehouses,
    loadingWarehouseProducts, loadingWarehouseCategories
  } = useData();

  const [search, setSearch] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseType>('marrakech');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Selection
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());

  // Filters
  const [stockStatusFilter, setStockStatusFilter] = useState<string>('all'); // all, in_stock, low_stock, out_of_stock
  const [priceRangeFilter, setPriceRangeFilter] = useState<string>('all'); // all, low, medium, high
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Date range filtering
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Modals
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isProductDetailsModalOpen, setIsProductDetailsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<WarehouseProduct | null>(null);
  const [selectedProductForDetails, setSelectedProductForDetails] = useState<WarehouseProduct | null>(null);

  // Delete confirmations
  const [deleteProductId, setDeleteProductId] = useState<string | null>(null);
  const [deleteCategoryId, setDeleteCategoryId] = useState<string | null>(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [showBulkDeleteCategoriesConfirm, setShowBulkDeleteCategoriesConfirm] = useState(false);
  const [categoryFormData, setCategoryFormData] = useState({ name: '' });
  const [productFormData, setProductFormData] = useState({
    name: '',
    sku: '',
    categoryId: '',
    quantity: 0,
    unitPrice: 0,
    purchasePrice: 0,
    alertThreshold: 5,
  });
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  // Get categories for selected warehouse
  const warehouseCategoriesList = useMemo(() =>
    warehouseCategories.filter(cat => cat.warehouse === selectedWarehouse).sort((a, b) => a.name.localeCompare(b.name)),
    [warehouseCategories, selectedWarehouse]
  );

  // Expand all categories when warehouse changes and clear selections
  useEffect(() => {
    const categoryIds = new Set(warehouseCategoriesList.map(cat => cat.id));
    setExpandedCategories(categoryIds);
    setSelectedProducts(new Set());
    setSelectedCategories(new Set());
  }, [selectedWarehouse, warehouseCategoriesList]);

  // Save to localStorage

  // Get products for selected warehouse, optionally filtered by category
  const warehouseProductsList = useMemo(() => {
    let filtered = warehouseProducts.filter(p => p.warehouse === selectedWarehouse);

    if (selectedCategory) {
      filtered = filtered.filter(p => p.categoryId === selectedCategory);
    }

    if (search) {
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(search.toLowerCase()))
      );
    }

    // Stock status filter
    if (stockStatusFilter !== 'all') {
      filtered = filtered.filter(p => {
        const isOutOfStock = p.quantity === 0;
        const isLowStock = p.quantity > 0 && p.quantity <= (p.alertThreshold || 10);
        const isInStock = p.quantity > (p.alertThreshold || 10);

        if (stockStatusFilter === 'out_of_stock') return isOutOfStock;
        if (stockStatusFilter === 'low_stock') return isLowStock;
        if (stockStatusFilter === 'in_stock') return isInStock;
        return true;
      });
    }

    // Price range filter
    if (priceRangeFilter !== 'all') {
      filtered = filtered.filter(p => {
        const price = p.purchasePrice || 0;
        if (priceRangeFilter === 'low') return price < 1000;
        if (priceRangeFilter === 'medium') return price >= 1000 && price < 5000;
        if (priceRangeFilter === 'high') return price >= 5000;
        return true;
      });
    }

    return filtered;
  }, [warehouseProducts, selectedWarehouse, selectedCategory, search, stockStatusFilter, priceRangeFilter]);

  // Group products by category
  const productsByCategory = useMemo(() => {
    const grouped: Record<string, WarehouseProduct[]> = {};
    warehouseProductsList.forEach(product => {
      if (!grouped[product.categoryId]) {
        grouped[product.categoryId] = [];
      }
      grouped[product.categoryId].push(product);
    });
    return grouped;
  }, [warehouseProductsList]);

  // Handle category creation
  const handleCreateCategory = async () => {
    if (!categoryFormData.name.trim()) {
      toast.error(language === 'fr' ? 'Le nom de la catégorie est requis' : 'Category name is required');
      return;
    }

    try {
      await addWarehouseCategory({
        name: categoryFormData.name.trim(),
        warehouse: selectedWarehouse,
      });
      setCategoryFormData({ name: '' });
      setIsCategoryModalOpen(false);
      toast.success(language === 'fr' ? 'Catégorie créée' : 'Category created');
    } catch (error) {
      // Toast error handled in context
    }
  };

  // Handle product creation/editing
  const handleCreateProduct = async () => {
    if (!productFormData.name.trim() || !productFormData.categoryId) {
      toast.error(language === 'fr' ? 'Veuillez remplir tous les champs requis' : 'Please fill all required fields');
      return;
    }

    try {
      if (editingProduct) {
        // Update existing product
        await updateWarehouseProduct(editingProduct.id, {
          name: productFormData.name.trim(),
          sku: productFormData.sku.trim() || '-',
          categoryId: productFormData.categoryId,
          quantity: productFormData.quantity,
          unitPrice: productFormData.unitPrice,
          purchasePrice: productFormData.purchasePrice,
          alertThreshold: productFormData.alertThreshold,
        });
        toast.success(language === 'fr' ? 'Produit modifié' : 'Product updated');
      } else {
        // Create new product
        await addWarehouseProduct({
          name: productFormData.name.trim(),
          sku: productFormData.sku.trim() || '-',
          categoryId: productFormData.categoryId,
          warehouse: selectedWarehouse,
          quantity: productFormData.quantity,
          unitPrice: productFormData.unitPrice,
          purchasePrice: productFormData.purchasePrice,
          alertThreshold: productFormData.alertThreshold,
        });
        toast.success(language === 'fr' ? 'Produit créé' : 'Product created');
      }

      setProductFormData({
        name: '',
        sku: '',
        categoryId: selectedCategory || '',
        quantity: 0,
        unitPrice: 0,
        purchasePrice: 0,
        alertThreshold: 5,
      });
      setEditingProduct(null);
      setIsProductModalOpen(false);
    } catch (error) {
      // Toast error handled in context
    }
  };

  // Handle edit product
  const handleEditProduct = (product: WarehouseProduct) => {
    setEditingProduct(product);
    setProductFormData({
      name: product.name,
      sku: product.sku === '-' ? '' : product.sku,
      categoryId: product.categoryId,
      quantity: product.quantity,
      unitPrice: product.unitPrice,
      purchasePrice: product.purchasePrice,
      alertThreshold: product.alertThreshold,
    });
    setIsProductModalOpen(true);
  };

  // Handle product selection
  const toggleProductSelection = (productId: string) => {
    setSelectedProducts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  // Handle select all products in category
  const toggleSelectAllInCategory = (categoryProducts: WarehouseProduct[]) => {
    const allSelected = categoryProducts.every(p => selectedProducts.has(p.id));
    if (allSelected) {
      setSelectedProducts(prev => {
        const newSet = new Set(prev);
        categoryProducts.forEach(p => newSet.delete(p.id));
        return newSet;
      });
    } else {
      setSelectedProducts(prev => {
        const newSet = new Set(prev);
        categoryProducts.forEach(p => newSet.add(p.id));
        return newSet;
      });
    }
  };

  // Handle category selection
  const toggleCategorySelection = (categoryId: string) => {
    setSelectedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  // Handle select all categories
  const toggleSelectAllCategories = () => {
    const allSelected = warehouseCategoriesList.every(cat => selectedCategories.has(cat.id));
    if (allSelected) {
      setSelectedCategories(new Set());
    } else {
      setSelectedCategories(new Set(warehouseCategoriesList.map(cat => cat.id)));
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedProducts.size === 0) {
      toast.error(language === 'fr' ? 'Aucun produit sélectionné' : 'No products selected');
      setShowBulkDeleteConfirm(false);
      return;
    }
    const count = selectedProducts.size;
    const idsToDelete = Array.from(selectedProducts);

    try {
      await Promise.all(idsToDelete.map(id => deleteWarehouseProduct(id)));
      setSelectedProducts(new Set());
      toast.success(language === 'fr' ? `${count} produit(s) supprimé(s)` : `${count} product(s) deleted`);
    } catch (error) {
      // Handle error
    }
    setShowBulkDeleteConfirm(false);
  };

  const handleBulkDuplicate = async () => {
    if (selectedProducts.size === 0) {
      toast.error(language === 'fr' ? 'Aucun produit sélectionné' : 'No products selected');
      return;
    }

    const productsToDuplicate = warehouseProducts.filter(p => selectedProducts.has(p.id));

    try {
      await Promise.all(productsToDuplicate.map(product => addWarehouseProduct({
        name: `${product.name} (${language === 'fr' ? 'Copie' : 'Copy'})`,
        sku: `${product.sku}-copy-${Math.random().toString(36).substring(7)}`,
        categoryId: product.categoryId,
        warehouse: product.warehouse,
        quantity: product.quantity,
        unitPrice: product.unitPrice,
        purchasePrice: product.purchasePrice,
        alertThreshold: product.alertThreshold,
      })));

      setSelectedProducts(new Set());
      toast.success(language === 'fr' ? `${productsToDuplicate.length} produit(s) dupliqué(s)` : `${productsToDuplicate.length} product(s) duplicated`);
    } catch (error) {
      // Handle error
    }
  };

  const handleBulkDeleteCategoriesConfirm = async () => {
    if (selectedCategories.size === 0) {
      toast.error(language === 'fr' ? 'Aucune catégorie sélectionnée' : 'No categories selected');
      setShowBulkDeleteCategoriesConfirm(false);
      return;
    }

    // Check if any selected category has products
    const categoriesWithProducts = warehouseCategoriesList.filter(cat => {
      if (!selectedCategories.has(cat.id)) return false;
      const productsInCategory = warehouseProducts.filter(p => p.categoryId === cat.id);
      return productsInCategory.length > 0;
    });

    if (categoriesWithProducts.length > 0) {
      toast.error(language === 'fr' ? 'Impossible de supprimer des catégories contenant des produits' : 'Cannot delete categories with products');
      setShowBulkDeleteCategoriesConfirm(false);
      return;
    }

    const count = selectedCategories.size;
    const idsToDelete = Array.from(selectedCategories);

    try {
      await Promise.all(idsToDelete.map(id => deleteWarehouseCategory(id)));
      setSelectedCategories(new Set());
      toast.success(language === 'fr' ? `${count} catégorie(s) supprimée(s)` : `${count} category(ies) deleted`);
    } catch (error) {
      // Handled in context
    }
    setShowBulkDeleteCategoriesConfirm(false);
  };

  const handleBulkDuplicateCategories = async () => {
    if (selectedCategories.size === 0) {
      toast.error(language === 'fr' ? 'Aucune catégorie sélectionnée' : 'No categories selected');
      return;
    }

    const categoriesToDuplicate = warehouseCategoriesList.filter(cat => selectedCategories.has(cat.id));

    try {
      await Promise.all(categoriesToDuplicate.map(category => addWarehouseCategory({
        name: `${category.name} (${language === 'fr' ? 'Copie' : 'Copy'})`,
        warehouse: category.warehouse,
      })));

      setSelectedCategories(new Set());
      toast.success(language === 'fr' ? `${categoriesToDuplicate.length} catégorie(s) dupliquée(s)` : `${categoriesToDuplicate.length} category(ies) duplicated`);
    } catch (error) {
      // Handled in context
    }
  };

  const handleDeleteCategoryConfirm = async (categoryId: string) => {
    const productsInCategory = warehouseProducts.filter(p => p.categoryId === categoryId);
    if (productsInCategory.length > 0) {
      toast.error(language === 'fr' ? 'Impossible de supprimer une catégorie contenant des produits' : 'Cannot delete category with products');
      setDeleteCategoryId(null);
      return;
    }

    try {
      await deleteWarehouseCategory(categoryId);
      toast.success(language === 'fr' ? 'Catégorie supprimée' : 'Category deleted');
    } catch (error) {
      // Handled
    }
    setDeleteCategoryId(null);
  };

  const handleDeleteProductConfirm = async (productId: string) => {
    try {
      await deleteWarehouseProduct(productId);
      toast.success(language === 'fr' ? 'Produit supprimé' : 'Product deleted');
    } catch (error) {
      // Handled
    }
    setDeleteProductId(null);
  };

  // Toggle category expansion
  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  // Handle view product details
  const handleViewProductDetails = (product: WarehouseProduct) => {
    setSelectedProductForDetails(product);
    setIsProductDetailsModalOpen(true);
  };

  const formatDateRange = () => {
    if (!startDate && !endDate) return language === 'fr' ? 'Sélectionner dates' : 'Select dates';
    if (startDate && endDate) return `${startDate} - ${endDate}`;
    if (startDate) return `${language === 'fr' ? 'Depuis' : 'From'} ${startDate}`;
    if (endDate) return `${language === 'fr' ? 'Jusqu\'à' : 'Until'} ${endDate}`;
    return language === 'fr' ? 'Sélectionner dates' : 'Select dates';
  };

  // Calculate stock statistics for selected warehouse
  const stockStats = useMemo(() => {
    const totalProducts = warehouseProductsList.length;
    const inStock = warehouseProductsList.filter(p => p.quantity > 0).length;
    const lowStock = warehouseProductsList.filter(p => p.quantity > 0 && p.quantity <= (p.alertThreshold || 10)).length;
    const outOfStock = warehouseProductsList.filter(p => p.quantity === 0).length;
    const totalValue = warehouseProductsList.reduce((sum, p) => sum + (p.quantity * (p.purchasePrice || 0)), 0);

    return { totalProducts, inStock, lowStock, outOfStock, totalValue };
  }, [warehouseProductsList]);

  const getWarehouseName = (warehouse: WarehouseType) => {
    switch (warehouse) {
      case 'marrakech': return 'Marrakech';
      case 'agadir': return 'Agadir';
      case 'ouarzazate': return 'Ouarzazate';
    }
  };

  const formatCurrency = useCallback((amount: number) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD',
      minimumFractionDigits: 2,
    }).format(amount);
  }, []);

  const isLoading = loadingWarehouseProducts || loadingWarehouseCategories;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">{language === 'fr' ? 'Chargement du stock...' : 'Loading stock...'}</p>
      </div>
    );
  }

  return (
    <React.Fragment>
      <div className="space-y-8 animate-fade-in pb-12">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
                <Package className="h-7 w-7 text-primary" />
              </div>
              {language === 'fr' ? 'Suivi de Stock' : 'Stock Tracking'} - {getWarehouseName(selectedWarehouse)}
            </h1>
            <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary/40 animate-pulse" />
              {warehouseProductsList.length} {language === 'fr' ? 'produits au total' : 'products in total'} - {warehouseCategoriesList.length} {language === 'fr' ? 'catégories' : 'categories'} - {getWarehouseName(selectedWarehouse)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {permissions?.canAccessStockTracking && (
              <Button
                onClick={() => setIsCategoryModalOpen(true)}
                variant="outline"
                className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-muted transition-all duration-300 shadow-sm flex items-center gap-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/5 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                  <FolderPlus className="h-4 w-4 text-primary" />
                </div>
                <span className="font-bold text-sm tracking-tight">{language === 'fr' ? 'Nouvelle Catégorie' : 'New Category'}</span>
              </Button>
            )}

            {permissions?.canAccessStockTracking && (
              <Button
                onClick={() => {
                  if (warehouseCategoriesList.length === 0) {
                    toast.error(language === 'fr' ? 'Veuillez d\'abord créer une catégorie' : 'Please create a category first');
                    return;
                  }
                  setEditingProduct(null);
                  setProductFormData({
                    name: '',
                    sku: '',
                    categoryId: selectedCategory || warehouseCategoriesList[0]?.id || '',
                    quantity: 0,
                    unitPrice: 0,
                    purchasePrice: 0,
                    alertThreshold: 5,
                  });
                  setIsProductModalOpen(true);
                }}
                className="h-12 px-8 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3"
              >
                <Plus className="h-5 w-5 stroke-[3]" />
                {language === 'fr' ? 'Nouveau Produit' : 'New Product'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: language === 'fr' ? 'Total Produits' : 'Total Products', value: stockStats.totalProducts.toString(), icon: Package, color: 'primary' },
          { title: language === 'fr' ? 'En Stock' : 'In Stock', value: stockStats.inStock.toString(), icon: TrendingUp, color: 'emerald' },
          { title: language === 'fr' ? 'Stock Faible' : 'Low Stock', value: stockStats.lowStock.toString(), icon: TrendingDown, color: 'amber' },
          { title: language === 'fr' ? 'Valeur Stock' : 'Stock Value', value: formatCurrency(stockStats.totalValue), icon: ArrowUpDown, color: 'blue' },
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

      {/* Stock Tracking Table */}
      <div className="glass-panel rounded-[2rem] border border-border bg-card shadow-2xl overflow-hidden relative group mt-12">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-30" />

        <Tabs value={selectedWarehouse} onValueChange={(value) => setSelectedWarehouse(value as WarehouseType)} className="w-full">
          <div className="p-8 border-b border-border bg-muted/20 px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4 flex-1 lg:max-w-md">
              <TabsList className="bg-muted/50 p-1.5 rounded-2xl border border-border h-14">
                {warehouses.map((warehouse) => (
                  <TabsTrigger
                    key={warehouse.id}
                    value={warehouse.id}
                    className="rounded-xl px-8 h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-lg font-bold transition-all duration-300 flex items-center gap-2"
                  >
                    <Warehouse className="h-4 w-4" />
                    {warehouse.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  placeholder={t('search')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-12 pl-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 font-medium transition-all"
                />
              </div>

              {/* Filter Button */}
              <Popover open={isFilterOpen} onOpenChange={setIsFilterOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-12 px-4 rounded-2xl border-border bg-card hover:bg-primary/5 hover:text-primary transition-all duration-300 shadow-sm"
                  >
                    <Filter className="h-4 w-4 mr-2" />
                    {language === 'fr' ? 'Filtres' : 'Filters'}
                    {(stockStatusFilter !== 'all' || priceRangeFilter !== 'all') && (
                      <span className="ml-2 w-2 h-2 rounded-full bg-primary" />
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[280px] p-6 rounded-3xl border-border bg-card shadow-2xl" align="end">
                  <div className="space-y-4">
                    <h4 className="font-bold text-foreground">{language === 'fr' ? 'Filtrer les produits' : 'Filter Products'}</h4>

                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {language === 'fr' ? 'Statut du stock' : 'Stock Status'}
                      </Label>
                      <select
                        value={stockStatusFilter}
                        onChange={(e) => setStockStatusFilter(e.target.value)}
                        className="w-full h-10 rounded-xl bg-muted/50 border border-border px-3 text-sm font-medium focus:ring-primary/20"
                      >
                        <option value="all">{language === 'fr' ? 'Tous' : 'All'}</option>
                        <option value="in_stock">{language === 'fr' ? 'En Stock' : 'In Stock'}</option>
                        <option value="low_stock">{language === 'fr' ? 'Stock Faible' : 'Low Stock'}</option>
                        <option value="out_of_stock">{language === 'fr' ? 'Rupture' : 'Out of Stock'}</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {language === 'fr' ? 'Gamme de prix' : 'Price Range'}
                      </Label>
                      <select
                        value={priceRangeFilter}
                        onChange={(e) => setPriceRangeFilter(e.target.value)}
                        className="w-full h-10 rounded-xl bg-muted/50 border border-border px-3 text-sm font-medium focus:ring-primary/20"
                      >
                        <option value="all">{language === 'fr' ? 'Tous' : 'All'}</option>
                        <option value="low">{language === 'fr' ? 'Bas (< 1000 MAD)' : 'Low (< 1000 MAD)'}</option>
                        <option value="medium">{language === 'fr' ? 'Moyen (1000-5000 MAD)' : 'Medium (1000-5000 MAD)'}</option>
                        <option value="high">{language === 'fr' ? 'Élevé (≥ 5000 MAD)' : 'High (≥ 5000 MAD)'}</option>
                      </select>
                    </div>

                    <div className="pt-2 flex gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setStockStatusFilter('all');
                          setPriceRangeFilter('all');
                          setIsFilterOpen(false);
                        }}
                        className="flex-1 rounded-xl text-xs font-bold"
                      >
                        {language === 'fr' ? 'Réinitialiser' : 'Reset'}
                      </Button>
                      <Button
                        onClick={() => setIsFilterOpen(false)}
                        className="flex-1 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                      >
                        {language === 'fr' ? 'Appliquer' : 'Apply'}
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {permissions?.canAccessStockTracking && (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (warehouseCategoriesList.length === 0) {
                      toast.error(language === 'fr' ? 'Veuillez d\'abord créer une catégorie' : 'Please create a category first');
                      return;
                    }
                    setEditingProduct(null);
                    setProductFormData({
                      name: '',
                      sku: '',
                      categoryId: selectedCategory || warehouseCategoriesList[0]?.id || '',
                      quantity: 0,
                      unitPrice: 0,
                      purchasePrice: 0,
                      alertThreshold: 5,
                    });
                    setIsProductModalOpen(true);
                  }}
                  className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-primary/5 hover:text-primary transition-all duration-300 shadow-sm flex items-center gap-3 group whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                  <span className="font-bold text-sm tracking-tight">{language === 'fr' ? 'Nouveau Produit' : 'New Product'}</span>
                </Button>
              )}
            </div>
          </div>

          {(['marrakech', 'agadir', 'ouarzazate'] as WarehouseType[]).map((warehouse) => {
            const currentWarehouseCategories = warehouseCategories.filter(cat => cat.warehouse === warehouse).sort((a, b) => a.name.localeCompare(b.name));
            let currentWarehouseProducts = warehouseProducts.filter(p => p.warehouse === warehouse);

            // Apply search filter
            if (search) {
              currentWarehouseProducts = currentWarehouseProducts.filter(p =>
                p.name.toLowerCase().includes(search.toLowerCase()) ||
                (p.sku && p.sku.toLowerCase().includes(search.toLowerCase()))
              );
            }

            // Apply stock status filter
            if (stockStatusFilter !== 'all') {
              currentWarehouseProducts = currentWarehouseProducts.filter(p => {
                if (stockStatusFilter === 'in_stock') return p.quantity > 0 && p.quantity > (p.alertThreshold || 10);
                if (stockStatusFilter === 'low_stock') return p.quantity > 0 && p.quantity <= (p.alertThreshold || 10);
                if (stockStatusFilter === 'out_of_stock') return p.quantity === 0;
                return true;
              });
            }

            // Apply price range filter
            if (priceRangeFilter !== 'all') {
              currentWarehouseProducts = currentWarehouseProducts.filter(p => {
                const price = p.unitPrice || 0;
                if (priceRangeFilter === 'low') return price < 1000;
                if (priceRangeFilter === 'medium') return price >= 1000 && price < 5000;
                if (priceRangeFilter === 'high') return price >= 5000;
                return true;
              });
            }

            // Apply category filter if selected
            if (selectedCategory) {
              currentWarehouseProducts = currentWarehouseProducts.filter(p => p.categoryId === selectedCategory);
            }

            const currentProductsByCategory = currentWarehouseProducts.reduce((acc, product) => {
              if (!acc[product.categoryId]) acc[product.categoryId] = [];
              acc[product.categoryId].push(product);
              return acc;
            }, {} as Record<string, typeof currentWarehouseProducts>);

            return (
              <TabsContent key={warehouse} value={warehouse} className="m-0 border-none outline-none">
                <div className="p-8 space-y-4">
                  {currentWarehouseCategories.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                      <div className="w-20 h-20 rounded-[2rem] bg-muted/30 flex items-center justify-center border border-dashed border-border mb-4">
                        <FolderPlus className="h-10 w-10 text-muted-foreground/40" />
                      </div>
                      <p className="text-lg font-bold text-muted-foreground mb-2">
                        {language === 'fr' ? 'Aucune catégorie' : 'No categories'}
                      </p>
                      <p className="text-sm text-muted-foreground mb-4">
                        {language === 'fr' ? 'Créez votre première catégorie pour commencer' : 'Create your first category to get started'}
                      </p>
                      <Button onClick={() => setIsCategoryModalOpen(true)} className="rounded-xl">
                        <FolderPlus className="h-4 w-4 mr-2" />
                        {language === 'fr' ? 'Créer une catégorie' : 'Create Category'}
                      </Button>
                    </div>
                  ) : (
                    <>
                      {/* Bulk Actions Bar for Products */}
                      {selectedProducts.size > 0 && (
                        <div className="glass-panel rounded-2xl p-4 border border-primary/20 bg-primary/5 flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                              <CheckSquare className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-bold text-foreground">
                                {selectedProducts.size} {language === 'fr' ? 'produit(s) sélectionné(s)' : 'product(s) selected'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedProducts(new Set())}
                              className="rounded-xl"
                            >
                              {language === 'fr' ? 'Désélectionner' : 'Deselect'}
                            </Button>
                            {permissions?.canAccessStockTracking && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={handleBulkDuplicate}
                                  className="rounded-xl"
                                >
                                  <Copy className="h-4 w-4 mr-2" />
                                  {language === 'fr' ? 'Dupliquer' : 'Duplicate'}
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setShowBulkDeleteConfirm(true)}
                                  className="rounded-xl"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  {language === 'fr' ? 'Supprimer' : 'Delete'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Bulk Actions Bar for Categories */}
                      {selectedCategories.size > 0 && (
                        <div className="glass-panel rounded-2xl p-4 border border-blue-500/20 bg-blue-500/5 flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                              <CheckSquare className="h-5 w-5 text-blue-600" />
                            </div>
                            <div>
                              <p className="font-bold text-foreground">
                                {selectedCategories.size} {language === 'fr' ? 'catégorie(s) sélectionnée(s)' : 'category(ies) selected'}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedCategories(new Set())}
                              className="rounded-xl"
                            >
                              {language === 'fr' ? 'Désélectionner' : 'Deselect'}
                            </Button>
                            {permissions?.canAccessStockTracking && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={handleBulkDuplicateCategories}
                                  className="rounded-xl"
                                >
                                  <Copy className="h-4 w-4 mr-2" />
                                  {language === 'fr' ? 'Dupliquer' : 'Duplicate'}
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => setShowBulkDeleteCategoriesConfirm(true)}
                                  className="rounded-xl"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  {language === 'fr' ? 'Supprimer' : 'Delete'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Category Filter with Selection */}
                      <div className="flex items-center gap-2 flex-wrap mb-4">
                        {permissions?.canAccessStockTracking && currentWarehouseCategories.length > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={toggleSelectAllCategories}
                            className="rounded-xl flex items-center gap-2"
                          >
                            {currentWarehouseCategories.every(cat => selectedCategories.has(cat.id)) ? (
                              <CheckSquare className="h-4 w-4 text-primary" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                            {language === 'fr' ? 'Tout sélectionner' : 'Select All'}
                          </Button>
                        )}
                        <Button
                          variant={selectedCategory === null ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(null)}
                          className="rounded-xl"
                        >
                          {language === 'fr' ? 'Toutes' : 'All'}
                        </Button>
                        {currentWarehouseCategories.map(category => {
                          const isSelected = selectedCategories.has(category.id);
                          return (
                            <Button
                              key={category.id}
                              variant={selectedCategory === category.id ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedCategory(category.id)}
                              className={cn(
                                "rounded-xl flex items-center gap-2",
                                isSelected && "border-primary/50 bg-primary/5"
                              )}
                            >
                              {permissions?.canAccessStockTracking && (
                                <div onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCategorySelection(category.id);
                                }}>
                                  {isSelected ? (
                                    <CheckSquare className="h-4 w-4 text-primary" />
                                  ) : (
                                    <Square className="h-4 w-4" />
                                  )}
                                </div>
                              )}
                              {category.name}
                            </Button>
                          );
                        })}
                      </div>

                      {/* Products by Category */}
                      <div className="space-y-3">
                        {currentWarehouseCategories.map(category => {
                          const categoryProducts = currentProductsByCategory[category.id] || [];
                          const isExpanded = expandedCategories.has(category.id);

                          if (selectedCategory && selectedCategory !== category.id) return null;

                          return (
                            <Collapsible
                              key={category.id}
                              open={isExpanded}
                              onOpenChange={() => toggleCategory(category.id)}
                            >
                              <div className={cn(
                                "glass-panel rounded-2xl border shadow-sm overflow-hidden transition-all",
                                selectedCategories.has(category.id)
                                  ? "border-primary/50 bg-primary/5"
                                  : "border-border bg-card"
                              )}>
                                <CollapsibleTrigger className="w-full">
                                  <div className="px-6 py-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                                    <div className="flex items-center gap-3">
                                      {permissions?.canAccessStockTracking && (
                                        <div onClick={(e) => {
                                          e.stopPropagation();
                                          toggleCategorySelection(category.id);
                                        }}>
                                          {selectedCategories.has(category.id) ? (
                                            <CheckSquare className="h-5 w-5 text-primary" />
                                          ) : (
                                            <Square className="h-5 w-5 text-muted-foreground" />
                                          )}
                                        </div>
                                      )}
                                      {isExpanded ? (
                                        <ChevronDownIcon className="h-5 w-5 text-muted-foreground" />
                                      ) : (
                                        <ChevronRight className="h-5 w-5 text-muted-foreground" />
                                      )}
                                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                                        <Package className="h-5 w-5 text-primary" />
                                      </div>
                                      <div>
                                        <p className="font-bold text-foreground">{category.name}</p>
                                        <p className="text-xs text-muted-foreground">
                                          {categoryProducts.length} {language === 'fr' ? 'produits' : 'products'}
                                        </p>
                                      </div>
                                    </div>
                                    {permissions?.canAccessStockTracking && (
                                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                        {categoryProducts.length > 0 && (
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleSelectAllInCategory(categoryProducts);
                                            }}
                                            className="h-8 w-8 rounded-lg"
                                            title={language === 'fr' ? 'Sélectionner tout' : 'Select all'}
                                          >
                                            {categoryProducts.every(p => selectedProducts.has(p.id)) ? (
                                              <CheckSquare className="h-4 w-4 text-primary" />
                                            ) : (
                                              <Square className="h-4 w-4" />
                                            )}
                                          </Button>
                                        )}
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setProductFormData(prev => ({ ...prev, categoryId: category.id }));
                                            setEditingProduct(null);
                                            setIsProductModalOpen(true);
                                          }}
                                          className="h-8 w-8 rounded-lg"
                                          title={language === 'fr' ? 'Ajouter un produit' : 'Add product'}
                                        >
                                          <Plus className="h-4 w-4" />
                                        </Button>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDeleteCategoryId(category.id);
                                          }}
                                          className="h-8 w-8 rounded-lg text-destructive hover:text-destructive"
                                          title={language === 'fr' ? 'Supprimer la catégorie' : 'Delete category'}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="border-t border-border">
                                    {categoryProducts.length === 0 ? (
                                      <div className="px-6 py-8 text-center">
                                        <p className="text-sm text-muted-foreground mb-4">
                                          {language === 'fr' ? 'Aucun produit dans cette catégorie' : 'No products in this category'}
                                        </p>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => {
                                            setProductFormData(prev => ({ ...prev, categoryId: category.id }));
                                            setIsProductModalOpen(true);
                                          }}
                                          className="rounded-xl"
                                        >
                                          <Plus className="h-4 w-4 mr-2" />
                                          {language === 'fr' ? 'Ajouter un produit' : 'Add Product'}
                                        </Button>
                                      </div>
                                    ) : (
                                      <div className="overflow-x-auto">
                                        <table className="w-full border-collapse">
                                          <thead>
                                            <tr className="border-b border-border bg-muted/10">
                                              {permissions?.canAccessStockTracking && (
                                                <th className="px-8 py-5 text-left">
                                                  <div className="flex items-center gap-3">
                                                    <div
                                                      className={cn(
                                                        "w-5 h-5 rounded-md border-2 border-primary/30 flex items-center justify-center cursor-pointer transition-all",
                                                        categoryProducts.every(p => selectedProducts.has(p.id)) && categoryProducts.length > 0 ? "bg-primary border-primary" : "hover:border-primary"
                                                      )}
                                                      onClick={() => {
                                                        const allSelected = categoryProducts.every(p => selectedProducts.has(p.id));
                                                        if (allSelected) {
                                                          setSelectedProducts(prev => {
                                                            const newSet = new Set(prev);
                                                            categoryProducts.forEach(p => newSet.delete(p.id));
                                                            return newSet;
                                                          });
                                                        } else {
                                                          setSelectedProducts(prev => {
                                                            const newSet = new Set(prev);
                                                            categoryProducts.forEach(p => newSet.add(p.id));
                                                            return newSet;
                                                          });
                                                        }
                                                      }}
                                                    >
                                                      {categoryProducts.every(p => selectedProducts.has(p.id)) && categoryProducts.length > 0 && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground stroke-[4]" />}
                                                    </div>
                                                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('product')}</span>
                                                  </div>
                                                </th>
                                              )}
                                              {!permissions?.canAccessStockTracking && (
                                                <th className="px-8 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('product')}</th>
                                              )}
                                              <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('quantity')}</th>
                                              <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('price')}</th>
                                              <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('status')}</th>
                                              <th className="px-8 py-5 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('actions')}</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-border/50">
                                            {categoryProducts.map((product) => {
                                              const isLowStock = product.quantity > 0 && product.quantity <= (product.alertThreshold || 10);
                                              const isOutOfStock = product.quantity === 0;
                                              const productValue = (product.quantity || 0) * (product.purchasePrice || 0);
                                              const margin = (product.unitPrice || 0) - (product.purchasePrice || 0);
                                              const marginPercent = (product.purchasePrice || 0) > 0
                                                ? ((margin / (product.purchasePrice || 1)) * 100).toFixed(1)
                                                : '0.0';
                                              const isSelected = selectedProducts.has(product.id);

                                              return (
                                                <tr key={product.id} className={cn(
                                                  "group hover:bg-primary/[0.02] transition-colors duration-300",
                                                  isSelected && "bg-primary/5"
                                                )}>
                                                  {permissions?.canAccessStockTracking && (
                                                    <td className="px-8 py-5">
                                                      <div className="flex items-center gap-4">
                                                        <div
                                                          className={cn(
                                                            "w-5 h-5 rounded-md border-2 border-primary/30 flex items-center justify-center cursor-pointer transition-all",
                                                            isSelected ? "bg-primary border-primary" : "hover:border-primary"
                                                          )}
                                                          onClick={() => toggleProductSelection(product.id)}
                                                        >
                                                          {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground stroke-[4]" />}
                                                        </div>
                                                        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                                                          <Package className="h-6 w-6 text-primary/60 group-hover:text-primary transition-colors" />
                                                        </div>
                                                        <div>
                                                          <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{product.name}</p>
                                                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{product.sku || '-'}</p>
                                                        </div>
                                                      </div>
                                                    </td>
                                                  )}
                                                  {!permissions?.canAccessStockTracking && (
                                                    <td className="px-8 py-5">
                                                      <div className="flex items-center gap-4">
                                                        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                                                          <Package className="h-6 w-6 text-primary/60 group-hover:text-primary transition-colors" />
                                                        </div>
                                                        <div>
                                                          <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{product.name}</p>
                                                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{product.sku || '-'}</p>
                                                        </div>
                                                      </div>
                                                    </td>
                                                  )}
                                                  <td className="px-6 py-5">
                                                    <div className="flex flex-col gap-1">
                                                      <p className={cn(
                                                        "text-sm font-bold text-foreground tracking-tight",
                                                        isOutOfStock ? "text-destructive" : isLowStock ? "text-warning" : "text-foreground"
                                                      )}>
                                                        {product.quantity} {language === 'fr' ? 'unités' : 'units'}
                                                      </p>
                                                      <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                                                        <div
                                                          className={cn(
                                                            "h-full rounded-full transition-all duration-1000",
                                                            isOutOfStock ? 'bg-rose-500' : isLowStock ? 'bg-amber-500' : 'bg-emerald-500'
                                                          )}
                                                          style={{ width: `${Math.min(100, Math.max(0, (product.quantity || 0) / (Math.max(1, product.alertThreshold) * 2 || 30) * 100))}%` }}
                                                        />
                                                      </div>
                                                    </div>
                                                  </td>
                                                  <td className="px-6 py-5">
                                                    <div>
                                                      <p className="text-base font-bold text-foreground tracking-tight">{formatCurrency(product.unitPrice || 0)}</p>
                                                      <p className="text-[10px] text-muted-foreground font-bold tracking-wider mt-0.5">{language === 'fr' ? 'Achat' : 'Purchase'}: {formatCurrency(product.purchasePrice || 0)}</p>
                                                    </div>
                                                  </td>
                                                  <td className="px-6 py-5">
                                                    <DropdownMenu>
                                                      <DropdownMenuTrigger asChild>
                                                        <Button
                                                          variant="ghost"
                                                          className={cn(
                                                            "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all duration-300 flex items-center gap-2",
                                                            isOutOfStock ? "bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20" :
                                                              isLowStock ? "bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500/20" :
                                                                "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20"
                                                          )}
                                                        >
                                                          {isOutOfStock ? (language === 'fr' ? 'Rupture' : 'Out of Stock') :
                                                            isLowStock ? (language === 'fr' ? 'Stock Faible' : 'Low Stock') :
                                                              (language === 'fr' ? 'En Stock' : 'In Stock')}
                                                          <ChevronDown className="h-3 w-3 opacity-50" />
                                                        </Button>
                                                      </DropdownMenuTrigger>
                                                      <DropdownMenuContent align="start" className="w-40 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                                        <DropdownMenuItem className="rounded-xl p-3 focus:bg-emerald-500/10 cursor-pointer">
                                                          <CheckCircle2 className="h-4 w-4 mr-3 text-emerald-500" />
                                                          <span className="font-bold text-xs tracking-tight text-emerald-600">{language === 'fr' ? 'En Stock' : 'In Stock'}</span>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem className="rounded-xl p-3 focus:bg-amber-500/10 cursor-pointer">
                                                          <TrendingDown className="h-4 w-4 mr-3 text-amber-500" />
                                                          <span className="font-bold text-xs tracking-tight text-amber-600">{language === 'fr' ? 'Stock Faible' : 'Low Stock'}</span>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem className="rounded-xl p-3 focus:bg-rose-500/10 cursor-pointer">
                                                          <Package className="h-4 w-4 mr-3 text-rose-500" />
                                                          <span className="font-bold text-xs tracking-tight text-rose-600">{language === 'fr' ? 'Rupture' : 'Out of Stock'}</span>
                                                        </DropdownMenuItem>
                                                      </DropdownMenuContent>
                                                    </DropdownMenu>
                                                  </td>
                                                  <td className="px-8 py-5 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                      <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleViewProductDetails(product)}
                                                        className="w-10 h-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-300"
                                                        title={language === 'fr' ? 'Voir les détails' : 'View details'}
                                                      >
                                                        <Eye className="h-5 w-5" />
                                                      </Button>
                                                      {permissions?.canAccessStockTracking && (
                                                        <>
                                                          <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleEditProduct(product)}
                                                            className="w-10 h-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all duration-300"
                                                            title={language === 'fr' ? 'Modifier' : 'Edit'}
                                                          >
                                                            <Edit className="h-5 w-5" />
                                                          </Button>
                                                          <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => setDeleteProductId(product.id)}
                                                            className="w-10 h-10 rounded-xl hover:bg-rose-500/10 hover:text-rose-500 transition-all duration-300"
                                                            title={language === 'fr' ? 'Supprimer' : 'Delete'}
                                                          >
                                                            <Trash2 className="h-5 w-5" />
                                                          </Button>
                                                        </>
                                                      )}
                                                    </div>
                                                  </td>
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>
                                </CollapsibleContent>
                              </div>
                            </Collapsible>
                          );
                        })}
                      </div>

                      {currentWarehouseProducts.length === 0 && search && (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                          <p className="text-lg font-bold text-muted-foreground mb-2">
                            {language === 'fr' ? 'Aucun produit trouvé' : 'No products found'}
                          </p>
                          <Button variant="outline" className="rounded-xl" onClick={() => setSearch('')}>
                            {language === 'fr' ? 'Réinitialiser la recherche' : 'Reset search'}
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </TabsContent>
            );
          })}
        </Tabs>
      </div>

      {/* Category Creation Modal */}
      <Dialog open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen}>
        <DialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {language === 'fr' ? 'Nouvelle Catégorie' : 'New Category'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{language === 'fr' ? 'Nom de la catégorie' : 'Category Name'}</Label>
              <Input
                value={categoryFormData.name}
                onChange={(e) => setCategoryFormData({ name: e.target.value })}
                placeholder={language === 'fr' ? 'Ex: Informatique, Mobilier...' : 'Ex: IT, Furniture...'}
                className="rounded-xl"
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {language === 'fr' ? 'Catégorie pour' : 'Category for'}: <span className="font-bold">{getWarehouseName(selectedWarehouse)}</span>
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCategoryModalOpen(false)} className="rounded-xl">
              {language === 'fr' ? 'Annuler' : 'Cancel'}
            </Button>
            <Button onClick={handleCreateCategory} className="rounded-xl bg-primary">
              {language === 'fr' ? 'Créer' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Product Creation Modal */}
      <Dialog open={isProductModalOpen} onOpenChange={(open) => {
        setIsProductModalOpen(open);
        if (!open) {
          setEditingProduct(null);
          setProductFormData({
            name: '',
            sku: '',
            categoryId: selectedCategory || '',
            quantity: 0,
            unitPrice: 0,
            purchasePrice: 0,
            alertThreshold: 5,
          });
        }
      }}>
        <DialogContent className="rounded-3xl border-border bg-card shadow-2xl max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingProduct
                ? (language === 'fr' ? 'Modifier le Produit' : 'Edit Product')
                : (language === 'fr' ? 'Nouveau Produit' : 'New Product')
              }
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{language === 'fr' ? 'Nom du produit' : 'Product Name'} *</Label>
                <Input
                  value={productFormData.name}
                  onChange={(e) => setProductFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={language === 'fr' ? 'Nom du produit' : 'Product name'}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('sku')}</Label>
                <Input
                  value={productFormData.sku}
                  onChange={(e) => setProductFormData(prev => ({ ...prev, sku: e.target.value }))}
                  placeholder={language === 'fr' ? 'Référence (optionnel)' : 'Reference (optional)'}
                  className="rounded-xl"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t('category')} *</Label>
              <select
                value={productFormData.categoryId}
                onChange={(e) => setProductFormData(prev => ({ ...prev, categoryId: e.target.value }))}
                className="w-full h-11 rounded-xl bg-muted/50 border border-border px-3 text-sm font-medium focus:ring-primary/20"
              >
                <option value="">{language === 'fr' ? 'Sélectionner une catégorie' : 'Select a category'}</option>
                {warehouseCategoriesList.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('quantity')}</Label>
                <Input
                  type="number"
                  value={productFormData.quantity}
                  onChange={(e) => setProductFormData(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                  className="rounded-xl"
                  min="0"
                />
              </div>
              <div className="space-y-2">
                <Label>{language === 'fr' ? 'Seuil d\'alerte' : 'Alert Threshold'}</Label>
                <Input
                  type="number"
                  value={productFormData.alertThreshold}
                  onChange={(e) => setProductFormData(prev => ({ ...prev, alertThreshold: parseInt(e.target.value) || 0 }))}
                  className="rounded-xl"
                  min="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('purchasePrice')}</Label>
                <Input
                  type="number"
                  value={productFormData.purchasePrice}
                  onChange={(e) => setProductFormData(prev => ({ ...prev, purchasePrice: parseFloat(e.target.value) || 0 }))}
                  className="rounded-xl"
                  min="0"
                  step="0.01"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('unitPrice')}</Label>
                <Input
                  type="number"
                  value={productFormData.unitPrice}
                  onChange={(e) => setProductFormData(prev => ({ ...prev, unitPrice: parseFloat(e.target.value) || 0 }))}
                  className="rounded-xl"
                  min="0"
                  step="0.01"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {language === 'fr' ? 'Produit pour' : 'Product for'}: <span className="font-bold">{getWarehouseName(selectedWarehouse)}</span>
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsProductModalOpen(false)} className="rounded-xl">
              {language === 'fr' ? 'Annuler' : 'Cancel'}
            </Button>
            <Button onClick={handleCreateProduct} className="rounded-xl bg-primary">
              {editingProduct
                ? (language === 'fr' ? 'Enregistrer' : 'Save')
                : (language === 'fr' ? 'Créer' : 'Create')
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Product Details Modal */}
      <Dialog open={isProductDetailsModalOpen} onOpenChange={setIsProductDetailsModalOpen}>
        <DialogContent className="rounded-3xl border-border bg-card shadow-2xl max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                <Package className="h-5 w-5 text-primary" />
              </div>
              {language === 'fr' ? 'Détails du Produit' : 'Product Details'}
            </DialogTitle>
          </DialogHeader>
          {selectedProductForDetails && (
            <div className="space-y-6 py-4">
              {/* Product Header */}
              <div className="glass-panel rounded-2xl p-6 border border-border bg-muted/20">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-foreground mb-2">{selectedProductForDetails.name}</h3>
                    <div className="flex items-center gap-4 flex-wrap">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{t('sku')}</p>
                        <p className="text-sm font-bold text-foreground">{selectedProductForDetails.sku || '-'}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{t('category')}</p>
                        <p className="text-sm font-bold text-foreground">
                          {warehouseCategories.find(cat => cat.id === selectedProductForDetails.categoryId)?.name || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{language === 'fr' ? 'Entrepôt' : 'Warehouse'}</p>
                        <p className="text-sm font-bold text-foreground">{getWarehouseName(selectedProductForDetails.warehouse)}</p>
                      </div>
                    </div>
                  </div>
                  <div className={cn(
                    "px-4 py-2 rounded-xl font-bold text-sm",
                    selectedProductForDetails.quantity === 0 ? "bg-destructive/10 text-destructive border border-destructive/20" :
                      selectedProductForDetails.quantity <= selectedProductForDetails.alertThreshold ? "bg-warning/10 text-warning border border-warning/20" :
                        "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                  )}>
                    {selectedProductForDetails.quantity === 0 ? (language === 'fr' ? 'Rupture' : 'Out of Stock') :
                      selectedProductForDetails.quantity <= selectedProductForDetails.alertThreshold ? (language === 'fr' ? 'Stock Faible' : 'Low Stock') :
                        (language === 'fr' ? 'En Stock' : 'In Stock')}
                  </div>
                </div>
              </div>

              {/* Stock Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="glass-panel rounded-2xl p-5 border border-border bg-card">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                      <Package className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('quantity')}</p>
                      <p className={cn(
                        "text-2xl font-bold",
                        selectedProductForDetails.quantity === 0 ? "text-destructive" :
                          selectedProductForDetails.quantity <= selectedProductForDetails.alertThreshold ? "text-warning" :
                            "text-foreground"
                      )}>
                        {selectedProductForDetails.quantity}
                      </p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-border">
                    <p className="text-xs text-muted-foreground mb-1">{language === 'fr' ? 'Seuil d\'alerte' : 'Alert Threshold'}</p>
                    <p className="text-sm font-bold text-foreground">{selectedProductForDetails.alertThreshold}</p>
                  </div>
                </div>

                <div className="glass-panel rounded-2xl p-5 border border-border bg-card">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                      <DollarSign className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Valeur Totale' : 'Total Value'}</p>
                      <p className="text-2xl font-bold text-foreground">
                        {formatCurrency((selectedProductForDetails.quantity || 0) * (selectedProductForDetails.purchasePrice || 0))}
                      </p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-border">
                    <p className="text-xs text-muted-foreground mb-1">{language === 'fr' ? 'Prix d\'achat unitaire' : 'Unit Purchase Price'}</p>
                    <p className="text-sm font-bold text-foreground">{formatCurrency(selectedProductForDetails.purchasePrice || 0)}</p>
                  </div>
                </div>
              </div>

              {/* Pricing Information */}
              <div className="glass-panel rounded-2xl p-6 border border-border bg-card">
                <h4 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-primary" />
                  {language === 'fr' ? 'Informations de Prix' : 'Pricing Information'}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('purchasePrice')}</p>
                    <p className="text-lg font-bold text-foreground">{formatCurrency(selectedProductForDetails.purchasePrice || 0)}</p>
                    <p className="text-xs text-muted-foreground">{language === 'fr' ? 'Prix d\'achat par unité' : 'Purchase price per unit'}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t('unitPrice')}</p>
                    <p className="text-lg font-bold text-foreground">{formatCurrency(selectedProductForDetails.unitPrice || 0)}</p>
                    <p className="text-xs text-muted-foreground">{language === 'fr' ? 'Prix de vente par unité' : 'Selling price per unit'}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Marge' : 'Margin'}</p>
                    <p className="text-lg font-bold text-emerald-600">
                      {formatCurrency((selectedProductForDetails.unitPrice || 0) - (selectedProductForDetails.purchasePrice || 0))}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedProductForDetails.purchasePrice > 0
                        ? `${((selectedProductForDetails.unitPrice - selectedProductForDetails.purchasePrice) / selectedProductForDetails.purchasePrice * 100).toFixed(1)}% ${language === 'fr' ? 'de marge' : 'margin'}`
                        : (language === 'fr' ? 'N/A' : 'N/A')
                      }
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Valeur Stock' : 'Stock Value'}</p>
                    <p className="text-lg font-bold text-foreground">
                      {formatCurrency((selectedProductForDetails.quantity || 0) * (selectedProductForDetails.purchasePrice || 0))}
                    </p>
                    <p className="text-xs text-muted-foreground">{language === 'fr' ? 'Quantité × Prix d\'achat' : 'Quantity × Purchase Price'}</p>
                  </div>
                </div>
              </div>

              {/* Additional Information */}
              <div className="glass-panel rounded-2xl p-6 border border-border bg-card">
                <h4 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                  <Package className="h-5 w-5 text-primary" />
                  {language === 'fr' ? 'Informations Supplémentaires' : 'Additional Information'}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Date de Création' : 'Created Date'}</p>
                    <p className="text-sm font-bold text-foreground">
                      {new Date(selectedProductForDetails.createdAt).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Statut du Stock' : 'Stock Status'}</p>
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-3 h-3 rounded-full",
                        selectedProductForDetails.quantity === 0 ? "bg-destructive" :
                          selectedProductForDetails.quantity <= selectedProductForDetails.alertThreshold ? "bg-warning" :
                            "bg-emerald-500"
                      )} />
                      <p className="text-sm font-bold text-foreground">
                        {selectedProductForDetails.quantity === 0 ? (language === 'fr' ? 'Rupture de stock' : 'Out of Stock') :
                          selectedProductForDetails.quantity <= selectedProductForDetails.alertThreshold ? (language === 'fr' ? 'Stock faible - Réapprovisionnement nécessaire' : 'Low Stock - Reorder Needed') :
                            (language === 'fr' ? 'Stock disponible' : 'Stock Available')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stock Level Indicator */}
              <div className="glass-panel rounded-2xl p-6 border border-border bg-card">
                <h4 className="text-lg font-bold text-foreground mb-4">{language === 'fr' ? 'Niveau de Stock' : 'Stock Level'}</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{language === 'fr' ? 'Stock actuel' : 'Current Stock'}</span>
                    <span className="font-bold text-foreground">{selectedProductForDetails.quantity} {language === 'fr' ? 'unités' : 'units'}</span>
                  </div>
                  <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full transition-all duration-300",
                        selectedProductForDetails.quantity === 0 ? "bg-destructive" :
                          selectedProductForDetails.quantity <= selectedProductForDetails.alertThreshold ? "bg-warning" :
                            "bg-emerald-500"
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(0, (selectedProductForDetails.quantity || 0) / (Math.max(1, selectedProductForDetails.alertThreshold) * 3 || 30) * 100))}%`
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>0</span>
                    <span>{selectedProductForDetails.alertThreshold} {language === 'fr' ? '(Seuil)' : '(Threshold)'}</span>
                    <span>{(selectedProductForDetails.alertThreshold * 3 || 30)} {language === 'fr' ? '(Optimal)' : '(Optimal)'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsProductDetailsModalOpen(false)} className="rounded-xl">
              {language === 'fr' ? 'Fermer' : 'Close'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
              onClick={() => deleteProductId && handleDeleteProductConfirm(deleteProductId)}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {language === 'fr' ? 'Supprimer' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Category Confirmation */}
      <AlertDialog open={deleteCategoryId !== null} onOpenChange={(open) => !open && setDeleteCategoryId(null)}>
        <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-destructive">
              {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {language === 'fr'
                ? 'Êtes-vous sûr de vouloir supprimer cette catégorie ? Cette action est irréversible. La catégorie ne peut être supprimée que si elle ne contient aucun produit.'
                : 'Are you sure you want to delete this category? This action cannot be undone. The category can only be deleted if it contains no products.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">
              {language === 'fr' ? 'Annuler' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteCategoryId && handleDeleteCategoryConfirm(deleteCategoryId)}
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
                ? `Êtes-vous sûr de vouloir supprimer ${selectedProducts.size} produit(s) sélectionné(s) ? Cette action est irréversible.`
                : `Are you sure you want to delete ${selectedProducts.size} selected product(s)? This action cannot be undone.`}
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

      {/* Bulk Delete Categories Confirmation */}
      <AlertDialog open={showBulkDeleteCategoriesConfirm} onOpenChange={setShowBulkDeleteCategoriesConfirm}>
        <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-destructive">
              {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {language === 'fr'
                ? `Êtes-vous sûr de vouloir supprimer ${selectedCategories.size} catégorie(s) sélectionnée(s) ? Cette action est irréversible. Les catégories ne peuvent être supprimées que si elles ne contiennent aucun produit.`
                : `Are you sure you want to delete ${selectedCategories.size} selected category(ies)? This action cannot be undone. Categories can only be deleted if they contain no products.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">
              {language === 'fr' ? 'Annuler' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDeleteCategoriesConfirm}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {language === 'fr' ? 'Supprimer' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </React.Fragment>
  );
};
