import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData, Invoice, InvoiceItem, WarehouseType } from '@/contexts/DataContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Search, ShoppingBag, Printer, Trash2, Eye, DollarSign, Clock, CheckCircle2, AlertCircle, CalendarDays, ChevronDown, Filter, MoreHorizontal, ShoppingCart, Truck, FileText, Receipt, FileDown, Download, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from "@/lib/utils";

type PurchaseType = 'purchase_order' | 'delivery_note' | 'invoice' | 'statement';

interface Purchase {
  id: string;
  number: string;
  name?: string;
  type: PurchaseType;
  supplierId: string;
  date: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  total: number;
  status: 'paid' | 'pending' | 'overdue';
  relatedPurchaseOrderId?: string; // For invoices, links to purchase order
  relatedInvoiceId?: string; // For purchase orders, links to invoice
  relatedInvoices?: string[]; // For statements, links to multiple invoices
  statementPeriod?: { start: string; end: string }; // For statements, date range
}

export const PurchasePage = () => {
  const { t, language } = useLanguage();
  const { permissions } = useAuth();
  const { suppliers, products, invoices, addInvoice, updateInvoice, deleteInvoice, warehouseProducts, warehouses } = useData();
  const { settings } = useSettings();
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<PurchaseType>('purchase_order');
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseType>('marrakech');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);
  const [deletePurchaseId, setDeletePurchaseId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    supplierId: '',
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


  // Purchases data - synced with localStorage and DataContext invoices
  const [purchases, setPurchases] = useState<Purchase[]>(() => {
    try {
      const saved = localStorage.getItem('purchases');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error('Error loading purchases from localStorage:', error);
      return [];
    }
  });

  // Sync purchases with localStorage
  useEffect(() => {
    try {
      localStorage.setItem('purchases', JSON.stringify(purchases));
    } catch (error) {
      console.error('Error saving purchases to localStorage:', error);
    }
  }, [purchases]);

  // Sync supplier invoices from DataContext to purchases (only add new ones)
  useEffect(() => {
    const supplierIds = new Set(suppliers.map(s => s.id));
    const supplierInvoices = invoices.filter(inv =>
      inv.type === 'invoice' && supplierIds.has(inv.clientId)
    );

    // Convert DataContext invoices to Purchase format
    const invoicePurchases: Purchase[] = supplierInvoices.map(inv => ({
      id: inv.id,
      number: inv.number,
      name: inv.name,
      type: 'invoice' as PurchaseType,
      supplierId: inv.clientId, // clientId is actually supplierId for supplier invoices
      date: inv.date,
      dueDate: inv.dueDate,
      items: inv.items,
      subtotal: inv.subtotal,
      vatRate: inv.vatRate,
      vatAmount: inv.vatAmount,
      total: inv.total,
      status: inv.status,
    }));

    // Sync shared invoices with local purchases state and handle related status updates
    setPurchases(prevPurchases => {
      let changed = false;
      const existingIds = new Set(prevPurchases.map(p => p.id));

      // 1. Update existing invoices from DataContext (sync status)
      let nextPurchases = prevPurchases.map(p => {
        if (p.type === 'invoice') {
          const remote = invoicePurchases.find(ri => ri.id === p.id);
          if (remote && remote.status !== p.status) {
            changed = true;
            return { ...p, status: remote.status };
          }
        }
        return p;
      });

      // 2. Add new invoices from DataContext
      const newInvoices = invoicePurchases.filter(inv => !existingIds.has(inv.id));
      if (newInvoices.length > 0) {
        nextPurchases = [...nextPurchases, ...newInvoices];
        changed = true;
      }

      // 3. Ensure status is synchronized between linked POs and Invoices
      const finalPurchases = nextPurchases.map(p => {
        if (p.type === 'purchase_order' && p.relatedInvoiceId) {
          const linkedInv = nextPurchases.find(li => li.id === p.relatedInvoiceId);
          if (linkedInv && linkedInv.status !== p.status) {
            changed = true;
            return { ...p, status: linkedInv.status };
          }
        } else if (p.type === 'invoice' && p.relatedPurchaseOrderId) {
          const linkedPO = nextPurchases.find(lp => lp.id === p.relatedPurchaseOrderId);
          if (linkedPO && linkedPO.status !== p.status) {
            changed = true;
            return { ...p, status: linkedPO.status };
          }
        }
        return p;
      });

      return changed ? finalPurchases : prevPurchases;
    });
  }, [invoices, suppliers]);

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

  const filteredPurchases = useMemo(() =>
    purchases.filter(purchase => {
      const supplier = suppliers.find(s => s.id === purchase.supplierId);
      const searchMatch = purchase.number.toLowerCase().includes(search.toLowerCase()) ||
        (supplier?.companyName?.toLowerCase().includes(search.toLowerCase()) ?? false);

      const typeMatch = purchase.type === selectedType;

      // Statement-specific status filtering
      let statusMatch = true;
      if (selectedType === 'statement' && statusFilter !== 'all') {
        statusMatch = purchase.status === statusFilter;
      }

      if (!startDate && !endDate) return searchMatch && typeMatch && statusMatch;

      const purchaseDate = new Date(purchase.date);
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();

      return searchMatch && typeMatch && statusMatch && purchaseDate >= start && purchaseDate <= end;
    }),
    [purchases, suppliers, search, selectedType, startDate, endDate, statusFilter]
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

  // Keep selection in sync with filtered list
  useEffect(() => {
    setSelectedIds(prev => prev.filter(id => filteredPurchases.some(p => p.id === id)));
  }, [filteredPurchases]);

  const handleOpenModal = () => {
    setSelectedPurchase(null);
    setIsViewMode(false);
    setFormData({
      name: '',
      supplierId: '',
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      items: [{ id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0 }],
    });
    setIsModalOpen(true);
  };

  const getPageTitle = () => {
    switch (selectedType) {
      case 'purchase_order': return language === 'fr' ? 'Bon de Commande' : 'Purchase Order';
      case 'delivery_note': return language === 'fr' ? 'Bon de Livraison' : 'Delivery Note';
      case 'invoice': return language === 'fr' ? 'Facture' : 'Invoice';
      case 'statement': return language === 'fr' ? 'Relevé' : 'Statement';
      default: return t('purchases');
    }
  };

  const getCreateButtonLabel = () => {
    switch (selectedType) {
      case 'purchase_order': return language === 'fr' ? 'Créer Bon de Commande' : 'Create Purchase Order';
      case 'delivery_note': return language === 'fr' ? 'Créer Bon de Livraison' : 'Create Delivery Note';
      case 'invoice': return language === 'fr' ? 'Créer Facture' : 'Create Invoice';
      case 'statement': return language === 'fr' ? 'Créer Relevé' : 'Create Statement';
      default: return t('createPurchase');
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
            ? { ...item, productId: product.id, description: product.name, unitPrice: product.purchasePrice }
            : item
        ),
      });
    }
  };

  const generatePurchaseNumber = (type: PurchaseType) => {
    // Format: prefixmonthyear/0001 (e.g., BC1225/0001, BL1225/0001, FC1225/0001)
    // The sequence resets to 0001 each month automatically
    // Example: BC1225/0030 (last doc in Dec 2025) -> BC0126/0001 (first doc in Jan 2026)
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear()).slice(-2); // Last 2 digits of year
    const monthYear = `${month}${year}`;

    const prefix = type === 'purchase_order' ? 'BC' :
      type === 'delivery_note' ? 'BL' :
        type === 'invoice' ? 'FC' : 'REV';

    // For purchase_order and invoice, they share the same sequential counter
    // For invoices, use the global list from DataContext to ensure uniqueness across Sales and Purchases
    if (type === 'invoice') {
      const currentMonthDocuments = invoices.filter(p => {
        if (p.type !== 'invoice') return false;
        const docDate = new Date(p.date);
        return docDate.getMonth() + 1 === now.getMonth() + 1 &&
          docDate.getFullYear() === now.getFullYear();
      });
      const count = currentMonthDocuments.length + 1;
      return `${prefix}${monthYear}/${String(count).padStart(4, '0')}`;
    }

    // For purchase orders, count both local purchases and global sales orders (invoices context)
    if (type === 'purchase_order') {
      const localDocs = purchases.filter(p => {
        if (p.type !== 'purchase_order') return false;
        const docDate = new Date(p.date);
        return docDate.getMonth() + 1 === now.getMonth() + 1 &&
          docDate.getFullYear() === now.getFullYear();
      });

      // Also count POs from the sales/client side (invoices context)
      const globalDocs = invoices.filter(inv => {
        if (inv.type !== 'purchase_order') return false;
        const docDate = new Date(inv.date);
        return docDate.getMonth() + 1 === now.getMonth() + 1 &&
          docDate.getFullYear() === now.getFullYear();
      });

      const count = localDocs.length + globalDocs.length + 1;
      return `${prefix}${monthYear}/${String(count).padStart(4, '0')}`;
    }

    // For delivery notes, count both local and global
    if (type === 'delivery_note') {
      const localDocs = purchases.filter(p => {
        if (p.type !== 'delivery_note') return false;
        const docDate = new Date(p.date);
        return docDate.getMonth() + 1 === now.getMonth() + 1 &&
          docDate.getFullYear() === now.getFullYear();
      });

      // Also count Delivery Notes from the sales/client side
      const globalDocs = invoices.filter(inv => {
        if (inv.type !== 'delivery_note') return false;
        const docDate = new Date(inv.date);
        return docDate.getMonth() + 1 === now.getMonth() + 1 &&
          docDate.getFullYear() === now.getFullYear();
      });

      const count = localDocs.length + globalDocs.length + 1;
      return `${prefix}${monthYear}/${String(count).padStart(4, '0')}`;
    }

    // Other document types (delivery_note, statement) have their own counters (resets each month)
    const currentMonthDocuments = purchases.filter(p => {
      if (p.type !== type) return false;
      const docDate = new Date(p.date);
      return docDate.getMonth() + 1 === now.getMonth() + 1 &&
        docDate.getFullYear() === now.getFullYear();
    });
    const count = currentMonthDocuments.length + 1;

    return `${prefix}${monthYear}/${String(count).padStart(4, '0')}`;
  };

  const handleSubmit = () => {
    const { subtotal, vatAmount, total } = calculateTotals(formData.items);

    if (selectedPurchase) {
      // Update existing
      const updated: Purchase = {
        ...selectedPurchase,
        name: formData.name,
        supplierId: formData.supplierId,
        date: formData.date,
        dueDate: formData.dueDate,
        items: formData.items,
        subtotal,
        vatAmount,
        total,
      };

      // If it's a purchase order with a related invoice, sync changes to the invoice
      if (selectedPurchase.type === 'purchase_order' && selectedPurchase.relatedInvoiceId) {
        const relatedInvoice = purchases.find(p => p.id === selectedPurchase.relatedInvoiceId);

        if (relatedInvoice) {
          const updatedInvoice: Purchase = {
            ...relatedInvoice,
            name: formData.name ? `${formData.name} - Facture` : undefined,
            supplierId: formData.supplierId,
            date: formData.date,
            dueDate: formData.dueDate,
            items: formData.items,
            subtotal,
            vatAmount,
            total,
          };

          // Update both purchase order and invoice in local state
          setPurchases(purchases.map(p =>
            p.id === selectedPurchase.id ? updated :
              p.id === relatedInvoice.id ? updatedInvoice :
                p
          ));

          // Also update invoice in DataContext
          const supplierIds = new Set(suppliers.map(s => s.id));
          if (supplierIds.has(relatedInvoice.supplierId)) {
            updateInvoice(relatedInvoice.id, {
              name: updatedInvoice.name,
              clientId: formData.supplierId,
              date: formData.date,
              dueDate: formData.dueDate,
              items: formData.items,
              subtotal,
              vatAmount,
              total,
            });
          }

          toast.success(language === 'fr' ? 'Bon de commande et facture mis à jour' : 'Purchase order and invoice updated');
        } else {
          // Related invoice not found, just update the purchase order
          setPurchases(purchases.map(p => p.id === selectedPurchase.id ? updated : p));
          toast.success(language === 'fr' ? 'Document mis à jour' : 'Document updated');
        }
      } else {
        // Not a purchase order with related invoice, handle normally
        setPurchases(purchases.map(p => p.id === selectedPurchase.id ? updated : p));

        // If it's an invoice, also update it in DataContext
        if (selectedPurchase.type === 'invoice') {
          const supplierIds = new Set(suppliers.map(s => s.id));
          if (supplierIds.has(selectedPurchase.supplierId)) {
            updateInvoice(selectedPurchase.id, {
              name: formData.name,
              clientId: formData.supplierId,
              date: formData.date,
              dueDate: formData.dueDate,
              items: formData.items,
              subtotal,
              vatAmount,
              total,
            });
          }
        }

        toast.success(language === 'fr' ? 'Document mis à jour' : 'Document updated');
      }
    } else {
      // Create new
      const newPurchase: Purchase = {
        id: crypto.randomUUID(),
        number: generatePurchaseNumber(selectedType),
        name: formData.name,
        type: selectedType,
        supplierId: formData.supplierId,
        date: formData.date,
        dueDate: formData.dueDate,
        items: formData.items,
        subtotal,
        vatRate: settings.vatRate,
        vatAmount,
        total,
        status: 'pending',
      };

      // If creating a purchase order, automatically create related invoice
      if (selectedType === 'purchase_order') {
        const relatedInvoice: Purchase = {
          id: crypto.randomUUID(),
          number: generatePurchaseNumber('invoice'),
          name: formData.name ? `${formData.name} - Facture` : undefined,
          type: 'invoice',
          supplierId: formData.supplierId,
          date: formData.date,
          dueDate: formData.dueDate,
          items: formData.items,
          subtotal,
          vatRate: settings.vatRate,
          vatAmount,
          total,
          status: 'pending',
          relatedPurchaseOrderId: newPurchase.id,
        };

        // Link purchase order to invoice
        newPurchase.relatedInvoiceId = relatedInvoice.id;

        // Also add invoice to DataContext so it appears in InvoicingPage
        addInvoice({
          id: relatedInvoice.id, // Pass the same ID to prevent duplication during sync
          type: 'invoice',
          number: relatedInvoice.number,
          name: relatedInvoice.name,
          clientId: formData.supplierId, // Use supplierId as clientId for supplier invoices
          date: relatedInvoice.date,
          dueDate: relatedInvoice.dueDate,
          items: relatedInvoice.items,
          subtotal: relatedInvoice.subtotal,
          vatRate: relatedInvoice.vatRate,
          vatAmount: relatedInvoice.vatAmount,
          total: relatedInvoice.total,
          status: relatedInvoice.status,
        });

        setPurchases([...purchases, newPurchase, relatedInvoice]);
        toast.success(language === 'fr' ? 'Bon de commande et facture créés avec succès' : 'Purchase order and invoice created successfully');
      } else if (selectedType === 'invoice') {
        // If creating an invoice directly, also add it to DataContext
        addInvoice({
          id: newPurchase.id, // Pass the same ID to prevent duplication during sync
          type: 'invoice',
          number: newPurchase.number,
          name: newPurchase.name,
          clientId: formData.supplierId, // Use supplierId as clientId for supplier invoices
          date: newPurchase.date,
          dueDate: newPurchase.dueDate,
          items: newPurchase.items,
          subtotal: newPurchase.subtotal,
          vatRate: newPurchase.vatRate,
          vatAmount: newPurchase.vatAmount,
          total: newPurchase.total,
          status: newPurchase.status,
        });

        // Automatic Stock Update: Increase stock for Supplier Invoices
        formData.items.forEach(item => {
          if (item.productId) {
            addStockMovement({
              productId: item.productId,
              type: 'IN',
              quantity: item.quantity,
              reason: `${language === 'fr' ? 'Réception achat' : 'Purchase receipt'} ${newPurchase.number}`,
              reference: newPurchase.number
            });
          }
        });
        toast.info(language === 'fr' ? 'Stock mis à jour automatiquement' : 'Stock updated automatically');

        setPurchases([...purchases, newPurchase]);
        toast.success(language === 'fr' ? 'Facture créée avec succès' : 'Invoice created successfully');
      } else {
        // Automatic Stock Update: Increase stock for Delivery Notes
        if (selectedType === 'delivery_note') {
          formData.items.forEach(item => {
            if (item.productId) {
              addStockMovement({
                productId: item.productId,
                type: 'IN',
                quantity: item.quantity,
                reason: `${language === 'fr' ? 'Réception livraison' : 'Delivery receipt'} ${newPurchase.number}`,
                reference: newPurchase.number
              });
            }
          });
          toast.info(language === 'fr' ? 'Stock mis à jour automatiquement' : 'Stock updated automatically');
        }

        setPurchases([...purchases, newPurchase]);
        toast.success(language === 'fr' ? 'Document créé avec succès' : 'Document created successfully');
      }
    }

    setIsModalOpen(false);
    setSelectedPurchase(null);
    setIsViewMode(false);
  };

  const handleDelete = (id: string) => {
    setDeletePurchaseId(id);
  };

  const handleDeleteConfirm = () => {
    if (deletePurchaseId) {
      const purchaseToDelete = purchases.find(p => p.id === deletePurchaseId);
      setPurchases(purchases.filter(p => p.id !== deletePurchaseId));

      // If it's an invoice, also delete it from DataContext
      if (purchaseToDelete && purchaseToDelete.type === 'invoice') {
        const supplierIds = new Set(suppliers.map(s => s.id));
        if (supplierIds.has(purchaseToDelete.supplierId)) {
          deleteInvoice(deletePurchaseId);
        }
      }

      toast.success(language === 'fr' ? 'Achat supprimé' : 'Purchase deleted');
      setDeletePurchaseId(null);
    }
  };

  const handlePrint = (purchase: Purchase) => {
    setSelectedPurchase(purchase);
    setIsPrintModalOpen(true);
  };

  const handleStatusChange = (purchase: Purchase, newStatus: 'paid' | 'pending' | 'overdue') => {
    // Determine linked document ID
    const relatedId = purchase.type === 'purchase_order' ? purchase.relatedInvoiceId : purchase.relatedPurchaseOrderId;
    const idsToUpdate = [purchase.id];
    if (relatedId) idsToUpdate.push(relatedId);

    // Update local purchases state
    setPurchases(prevPurchases => prevPurchases.map(p =>
      idsToUpdate.includes(p.id) ? { ...p, status: newStatus } : p
    ));

    // Update shared context if it involves an invoice
    const supplierIds = new Set(suppliers.map(s => s.id));

    // 1. If current document is an invoice
    if (purchase.type === 'invoice' && supplierIds.has(purchase.supplierId)) {
      updateInvoice(purchase.id, { status: newStatus });
    }

    // 2. If it's a purchase order with a linked invoice, update that invoice too
    if (purchase.type === 'purchase_order' && purchase.relatedInvoiceId) {
      const relatedInv = purchases.find(p => p.id === purchase.relatedInvoiceId);
      if (relatedInv && supplierIds.has(relatedInv.supplierId)) {
        updateInvoice(relatedInv.id, { status: newStatus });
      }
    }

    toast.success(language === 'fr' ? 'Statut mis à jour' : 'Status updated');

    // Special logic for PO -> Paid: automatically show the related invoice for convenience
    if (purchase.type === 'purchase_order' && newStatus === 'paid' && purchase.relatedInvoiceId) {
      const relatedInvoice = purchases.find(p => p.id === purchase.relatedInvoiceId);
      if (relatedInvoice) {
        const updatedInvoice = { ...relatedInvoice, status: 'paid' as const };
        setSelectedPurchase(updatedInvoice);
        setIsViewMode(true);
        setFormData({
          name: updatedInvoice.name || '',
          supplierId: updatedInvoice.supplierId,
          date: updatedInvoice.date,
          dueDate: updatedInvoice.dueDate,
          items: updatedInvoice.items,
        });
        setIsModalOpen(true);
        toast.info(language === 'fr' ? 'Facture liée affichée' : 'Related invoice displayed');
      }
    }
  };

  const getStatusStyle = (status: Purchase['status']) => {
    switch (status) {
      case 'paid': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'pending': return 'bg-warning/10 text-warning border-warning/20';
      case 'overdue': return 'bg-destructive/10 text-destructive border-destructive/20';
    }
  };

  const { subtotal, vatAmount, total } = calculateTotals(formData.items);

  const selectedCount = selectedIds.length;
  const isAllSelected = filteredPurchases.length > 0 && selectedCount === filteredPurchases.length;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPurchases.map(p => p.id));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(language === 'fr' ? 'Supprimer les éléments sélectionnés ?' : 'Delete selected items?')) return;

    const selectedSet = new Set(selectedIds);
    const toDelete = purchases.filter(p => selectedSet.has(p.id));
    const supplierIds = new Set(suppliers.map(s => s.id));

    toDelete.forEach(item => {
      if (item.type === 'invoice' && supplierIds.has(item.supplierId)) {
        deleteInvoice(item.id);
      }
    });

    setPurchases(prev => prev.filter(p => !selectedSet.has(p.id)));
    setSelectedIds([]);
    toast.success(language === 'fr' ? 'Éléments supprimés' : 'Items deleted');
  };

  const handleBulkPrint = () => {
    if (selectedIds.length === 0) return;
    const first = purchases.find(p => p.id === selectedIds[0]);
    if (first) {
      setSelectedPurchase(first);
      setIsPrintModalOpen(true);
    }
  };

  const handleExportSelected = () => {
    if (selectedIds.length === 0) return;
    const selectedSet = new Set(selectedIds);
    const rows = purchases.filter(p => selectedSet.has(p.id)).map(p => {
      const supplier = suppliers.find(s => s.id === p.supplierId);
      return [
        p.number,
        p.name || '',
        supplier?.companyName || '',
        p.type,
        p.status,
        p.date,
        p.dueDate,
        p.total,
      ].map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',');
    });

    const header = ['number', 'name', 'supplier', 'type', 'status', 'date', 'dueDate', 'total'].join(',');
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `purchases-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'fr' ? 'Export CSV généré' : 'CSV export generated');
  };

  // Calculate summary stats
  const totalSpent = filteredPurchases.reduce((sum, p) => sum + p.total, 0);
  const paidPurchases = filteredPurchases.filter(p => p.status === 'paid');
  const pendingPurchases = filteredPurchases.filter(p => p.status === 'pending');
  const overduePurchases = filteredPurchases.filter(p => p.status === 'overdue');
  const paidAmount = paidPurchases.reduce((sum, p) => sum + p.total, 0);
  const pendingAmount = pendingPurchases.reduce((sum, p) => sum + p.total, 0);
  const overdueAmount = overduePurchases.reduce((sum, p) => sum + p.total, 0);

  // Statement-specific stats (only invoices)
  const statementInvoices = purchases.filter(p => {
    if (p.type !== 'invoice') return false;
    const supplier = suppliers.find(s => s.id === p.supplierId);
    const searchMatch = search === '' || p.number.toLowerCase().includes(search.toLowerCase()) ||
      (supplier?.companyName?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const statusMatch = statusFilter === 'all' || p.status === statusFilter;
    if (!startDate && !endDate) return searchMatch && statusMatch;
    const purchaseDate = new Date(p.date);
    const start = startDate ? new Date(startDate) : new Date(0);
    const end = endDate ? new Date(endDate) : new Date();
    return searchMatch && statusMatch && purchaseDate >= start && purchaseDate <= end;
  });
  const statementTotalAmount = statementInvoices.reduce((sum, p) => sum + p.total, 0);
  const statementPaidAmount = statementInvoices.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.total, 0);
  const statementPendingAmount = statementInvoices.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.total, 0);
  const statementOverdueAmount = statementInvoices.filter(p => p.status === 'overdue').reduce((sum, p) => sum + p.total, 0);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
              <ShoppingBag className="h-7 w-7 text-primary" />
            </div>
            {getPageTitle()}
          </h1>
          <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary/40 animate-pulse" />
            {filteredPurchases.length} {getPageTitle().toLowerCase()} {language === 'fr' ? 'au total' : 'in total'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Advanced Date Range Picker */}
          <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-muted transition-all duration-300 shadow-sm flex items-center gap-3 group"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/5 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                  <CalendarDays className="h-4 w-4 text-primary" />
                </div>
                <span className="font-bold text-sm tracking-tight">{formatDateRange()}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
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
                    className="flex-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold px-6"
                  >
                    {language === 'fr' ? 'Appliquer' : 'Apply'}
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Bulk Actions */}
          {selectedIds.length > 0 && (
            <>
              <span className="text-sm text-muted-foreground self-center px-2 font-bold">
                {selectedIds.length} {language === 'fr' ? 'sélectionné(s)' : 'selected'}
              </span>
              <Button
                variant="outline"
                onClick={handleBulkDelete}
                className="h-12 px-6 rounded-2xl border-destructive text-destructive hover:bg-destructive/10 transition-all duration-300 shadow-sm flex items-center gap-3"
              >
                <Trash2 className="h-4 w-4" />
                <span className="font-bold text-sm tracking-tight">{language === 'fr' ? 'Supprimer' : 'Delete'}</span>
              </Button>
            </>
          )}

          {/* Export Premium Button */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-12 px-6 rounded-2xl border-border bg-card hover:bg-muted transition-all duration-300 shadow-sm flex items-center gap-3 group">
                <div className="w-8 h-8 rounded-lg bg-accent/5 flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                  <Download className="h-4 w-4 text-accent" />
                </div>
                <span className="font-bold text-sm tracking-tight">{language === 'fr' ? 'Exporter' : 'Export'}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-border bg-card shadow-2xl">
              <DropdownMenuItem onClick={handleExportSelected} className="rounded-xl p-3 focus:bg-primary/5 cursor-pointer group">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center mr-3 group-hover:bg-emerald-500/20 transition-colors">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                </div>
                <span className="font-bold text-sm tracking-tight">Export CSV</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {permissions?.canAccessPurchase && (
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
            { title: language === 'fr' ? 'Montant Payé' : 'Paid Amount', value: formatCurrency(statementPaidAmount), icon: CheckCircle2, color: 'emerald' },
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
            { title: language === 'fr' ? 'Total Dépensé' : 'Total Spent', value: formatCurrency(totalSpent), icon: DollarSign, color: 'primary' },
            { title: language === 'fr' ? 'Total Payé' : 'Total Paid', value: formatCurrency(paidAmount), icon: CheckCircle2, color: 'emerald' },
            { title: language === 'fr' ? 'En Attente' : 'Pending Amount', value: formatCurrency(pendingAmount), icon: Clock, color: 'amber' },
            { title: language === 'fr' ? 'Achats' : 'Purchases', value: filteredPurchases.length.toString(), icon: ShoppingBag, color: 'blue' },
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

      {/* Purchases Table */}
      <div className="glass-panel rounded-[2rem] border border-border bg-card shadow-2xl overflow-hidden relative group mt-12">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-30" />

        <Tabs value={selectedType} onValueChange={(value) => setSelectedType(value as PurchaseType)} className="w-full">
          <div className="border-b border-border bg-muted/20 px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <TabsList className="bg-muted/50 p-1.5 rounded-2xl border border-border h-14">
              {[
                { value: 'purchase_order', label: language === 'fr' ? 'Bon de Commande' : 'Purchase Order', icon: ShoppingCart },
                { value: 'delivery_note', label: language === 'fr' ? 'Bon de Livraison' : 'Delivery Note', icon: Truck },
                { value: 'invoice', label: language === 'fr' ? 'Facture' : 'Invoice', icon: FileText },
                { value: 'statement', label: language === 'fr' ? 'Relevé' : 'Statement', icon: Receipt },
              ].map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="rounded-xl px-8 h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-lg font-bold transition-all duration-300 flex items-center gap-2"
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <div className="flex items-center gap-4 flex-1 lg:max-w-md">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  placeholder={language === 'fr' ? 'Rechercher un document...' : 'Search document...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-12 pl-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 font-medium transition-all"
                />
              </div>
            </div>
          </div>

          {/* Statement Tab - Special Layout */}
          {selectedType === 'statement' ? (
            <TabsContent value="statement" className="m-0 border-none outline-none">
              {/* Statement-specific filters */}
              <div className="px-8 py-6 border-b border-border bg-muted/10 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-bold text-muted-foreground uppercase tracking-wider">
                    {language === 'fr' ? 'Filtrer par statut:' : 'Filter by status:'}
                  </span>
                </div>
                <div className="flex gap-2">
                  {[
                    { value: 'all', label: language === 'fr' ? 'Tous' : 'All', color: 'bg-muted' },
                    { value: 'paid', label: language === 'fr' ? 'Payé' : 'Paid', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' },
                    { value: 'pending', label: language === 'fr' ? 'En attente' : 'Pending', color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
                    { value: 'overdue', label: language === 'fr' ? 'En retard' : 'Overdue', color: 'bg-rose-500/10 text-rose-600 border-rose-500/20' },
                  ].map((filter) => (
                    <Button
                      key={filter.value}
                      variant={statusFilter === filter.value ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setStatusFilter(filter.value as typeof statusFilter)}
                      className={cn(
                        "h-9 px-4 rounded-xl font-bold text-xs transition-all duration-300",
                        statusFilter === filter.value ? 'shadow-lg' : filter.color
                      )}
                    >
                      {filter.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/10">
                      <th className="px-4 py-5 text-left">
                        <Checkbox
                          checked={isAllSelected}
                          onCheckedChange={toggleSelectAll}
                          aria-label={language === 'fr' ? 'Sélectionner tout' : 'Select all'}
                          className="rounded-md"
                        />
                      </th>
                      <th className="px-8 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Facture' : 'Invoice'}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('supplier')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Date Facture' : 'Invoice Date'}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Date Échéance' : 'Due Date'}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('total')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Statut Paiement' : 'Payment Status'}</th>
                      <th className="px-8 py-5 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {purchases.filter(p => {
                      // For statement tab, show all invoices with status and date filtering
                      if (p.type !== 'invoice') return false;

                      const supplier = suppliers.find(s => s.id === p.supplierId);
                      const searchMatch = search === '' || p.number.toLowerCase().includes(search.toLowerCase()) ||
                        (supplier?.companyName?.toLowerCase().includes(search.toLowerCase()) ?? false);

                      const statusMatch = statusFilter === 'all' || p.status === statusFilter;

                      if (!startDate && !endDate) return searchMatch && statusMatch;

                      const purchaseDate = new Date(p.date);
                      const start = startDate ? new Date(startDate) : new Date(0);
                      const end = endDate ? new Date(endDate) : new Date();

                      return searchMatch && statusMatch && purchaseDate >= start && purchaseDate <= end;
                    }).map((purchase) => {
                      const supplier = suppliers.find(s => s.id === purchase.supplierId);
                      const daysOverdue = purchase.status === 'overdue' || purchase.status === 'pending' ? getDaysOverdue(purchase.dueDate) : 0;
                      return (
                        <tr key={purchase.id} className="group hover:bg-primary/[0.02] transition-colors duration-300">
                          <td className="px-4 py-5">
                            <Checkbox
                              checked={selectedIds.includes(purchase.id)}
                              onCheckedChange={() => toggleSelect(purchase.id)}
                              aria-label={language === 'fr' ? 'Sélectionner la ligne' : 'Select row'}
                              className="rounded-md"
                            />
                          </td>
                          <td className="px-8 py-5">
                            <div>
                              <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{purchase.number}</p>
                              {purchase.name && <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{purchase.name}</p>}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                                {supplier?.logo ? (
                                  <img src={supplier.logo} alt="" className="w-6 h-6 object-contain" />
                                ) : (
                                  <ShoppingBag className="h-5 w-5 text-muted-foreground" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{supplier?.companyName || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground font-medium">{supplier?.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <p className="text-sm font-bold text-foreground tracking-tight">{new Date(purchase.date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-sm font-bold text-foreground tracking-tight">{new Date(purchase.dueDate).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                              {daysOverdue > 0 && (
                                <p className="text-[10px] font-bold text-rose-500 uppercase tracking-wider mt-0.5 flex items-center gap-1">
                                  <AlertCircle className="h-3 w-3" />
                                  {daysOverdue} {language === 'fr' ? 'jours de retard' : 'days overdue'}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-base font-bold text-foreground tracking-tight">{formatCurrency(purchase.total)}</p>
                              <p className="text-[10px] text-muted-foreground font-bold tracking-wider mt-0.5">{t('tax')}: {formatCurrency(purchase.vatAmount)}</p>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex flex-col gap-2">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    className={cn(
                                      "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all duration-300 flex items-center gap-2",
                                      getStatusStyle(purchase.status)
                                    )}
                                  >
                                    {purchase.status === 'paid' && <CheckCircle2 className="h-3 w-3" />}
                                    {purchase.status === 'pending' && <Clock className="h-3 w-3" />}
                                    {purchase.status === 'overdue' && <AlertCircle className="h-3 w-3" />}
                                    {t(purchase.status)}
                                    <ChevronDown className="h-3 w-3 ml-1 opacity-50" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-40 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                  <DropdownMenuItem onClick={() => handleStatusChange(purchase, 'paid')} className="rounded-xl p-3 focus:bg-emerald-500/10 cursor-pointer">
                                    <CheckCircle2 className="h-4 w-4 mr-3 text-emerald-500" />
                                    <span className="font-bold text-xs tracking-tight text-emerald-600">{t('paid')}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(purchase, 'pending')} className="rounded-xl p-3 focus:bg-amber-500/10 cursor-pointer">
                                    <Clock className="h-4 w-4 mr-3 text-amber-500" />
                                    <span className="font-bold text-xs tracking-tight text-amber-600">{t('pending')}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(purchase, 'overdue')} className="rounded-xl p-3 focus:bg-rose-500/10 cursor-pointer">
                                    <AlertCircle className="h-4 w-4 mr-3 text-rose-500" />
                                    <span className="font-bold text-xs tracking-tight text-rose-600">{t('overdue')}</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                              {/* Show related purchase order link for invoices */}
                              {purchase.relatedPurchaseOrderId && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const relatedPO = purchases.find(p => p.id === purchase.relatedPurchaseOrderId);
                                    if (relatedPO) {
                                      setSelectedPurchase(relatedPO);
                                      setIsViewMode(true);
                                      setFormData({
                                        name: relatedPO.name || '',
                                        supplierId: relatedPO.supplierId,
                                        date: relatedPO.date,
                                        dueDate: relatedPO.dueDate,
                                        items: relatedPO.items,
                                      });
                                      setIsModalOpen(true);
                                    }
                                  }}
                                  className="h-6 px-2 text-[10px] text-primary hover:text-primary hover:bg-primary/10"
                                >
                                  <ShoppingCart className="h-3 w-3 mr-1" />
                                  {language === 'fr' ? 'Voir BC' : 'View PO'}
                                </Button>
                              )}
                            </div>
                          </td>
                          <td className="px-8 py-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setSelectedPurchase(purchase);
                                  setIsViewMode(true);
                                  setFormData({
                                    name: purchase.name || '',
                                    supplierId: purchase.supplierId,
                                    date: purchase.date,
                                    dueDate: purchase.dueDate,
                                    items: purchase.items,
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
                                onClick={() => handlePrint(purchase)}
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
                                      setSelectedPurchase(purchase);
                                      setIsViewMode(false);
                                      setFormData({
                                        name: purchase.name || '',
                                        supplierId: purchase.supplierId,
                                        date: purchase.date,
                                        dueDate: purchase.dueDate,
                                        items: purchase.items,
                                      });
                                      setIsModalOpen(true);
                                    }}
                                    className="rounded-xl p-3 focus:bg-primary/5 cursor-pointer text-primary"
                                  >
                                    <Eye className="h-4 w-4 mr-3" />
                                    <span className="font-bold text-xs tracking-tight">{language === 'fr' ? 'Modifier' : 'Edit'}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDelete(purchase.id)}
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
                    {purchases.filter(p => {
                      if (p.type !== 'invoice') return false;
                      const supplier = suppliers.find(s => s.id === p.supplierId);
                      const searchMatch = search === '' || p.number.toLowerCase().includes(search.toLowerCase()) ||
                        (supplier?.companyName?.toLowerCase().includes(search.toLowerCase()) ?? false);
                      const statusMatch = statusFilter === 'all' || p.status === statusFilter;
                      if (!startDate && !endDate) return searchMatch && statusMatch;
                      const purchaseDate = new Date(p.date);
                      const start = startDate ? new Date(startDate) : new Date(0);
                      const end = endDate ? new Date(endDate) : new Date();
                      return searchMatch && statusMatch && purchaseDate >= start && purchaseDate <= end;
                    }).length === 0 && (
                        <tr>
                          <td colSpan={8} className="px-8 py-24 text-center">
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
            /* Regular Tabs Content for other document types */
            <TabsContent value={selectedType} className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/10">
                      <th className="px-4 py-5 text-left">
                        <Checkbox
                          checked={isAllSelected}
                          onCheckedChange={toggleSelectAll}
                          aria-label={language === 'fr' ? 'Sélectionner tout' : 'Select all'}
                          className="rounded-md"
                        />
                      </th>
                      <th className="px-8 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('number')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('supplier')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('date')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('total')}</th>
                      <th className="px-6 py-5 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('status')}</th>
                      <th className="px-8 py-5 text-right text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {filteredPurchases.map((purchase) => {
                      const supplier = suppliers.find(s => s.id === purchase.supplierId);
                      return (
                        <tr key={purchase.id} className="group hover:bg-primary/[0.02] transition-colors duration-300">
                          <td className="px-4 py-5">
                            <Checkbox
                              checked={selectedIds.includes(purchase.id)}
                              onCheckedChange={() => toggleSelect(purchase.id)}
                              aria-label={language === 'fr' ? 'Sélectionner la ligne' : 'Select row'}
                              className="rounded-md"
                            />
                          </td>
                          <td className="px-8 py-5">
                            <div>
                              <p className="font-bold text-foreground group-hover:text-primary transition-colors tracking-tight">{purchase.number}</p>
                              {purchase.name && <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">{purchase.name}</p>}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-colors">
                                {supplier?.logo ? (
                                  <img src={supplier.logo} alt="" className="w-6 h-6 object-contain" />
                                ) : (
                                  <ShoppingBag className="h-5 w-5 text-muted-foreground" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{supplier?.companyName || 'N/A'}</p>
                                <p className="text-xs text-muted-foreground font-medium">{supplier?.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-sm font-bold text-foreground tracking-tight">{new Date(purchase.date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">{t('dueDate')}: {new Date(purchase.dueDate).toLocaleDateString()}</p>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div>
                              <p className="text-base font-bold text-foreground tracking-tight">{formatCurrency(purchase.total)}</p>
                              <p className="text-[10px] text-muted-foreground font-bold tracking-wider mt-0.5">{t('tax')}: {formatCurrency(purchase.vatAmount)}</p>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex flex-col gap-2">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    className={cn(
                                      "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all duration-300",
                                      getStatusStyle(purchase.status)
                                    )}
                                  >
                                    {t(purchase.status)}
                                    <ChevronDown className="h-3 w-3 ml-2 opacity-50" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-40 p-2 rounded-2xl border-border bg-card shadow-2xl">
                                  <DropdownMenuItem onClick={() => handleStatusChange(purchase, 'paid')} className="rounded-xl p-3 focus:bg-emerald-500/10 cursor-pointer">
                                    <CheckCircle2 className="h-4 w-4 mr-3 text-emerald-500" />
                                    <span className="font-bold text-xs tracking-tight text-emerald-600">{t('paid')}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(purchase, 'pending')} className="rounded-xl p-3 focus:bg-amber-500/10 cursor-pointer">
                                    <Clock className="h-4 w-4 mr-3 text-amber-500" />
                                    <span className="font-bold text-xs tracking-tight text-amber-600">{t('pending')}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(purchase, 'overdue')} className="rounded-xl p-3 focus:bg-rose-500/10 cursor-pointer">
                                    <AlertCircle className="h-4 w-4 mr-3 text-rose-500" />
                                    <span className="font-bold text-xs tracking-tight text-rose-600">{t('overdue')}</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                              {/* Show related invoice link for purchase orders */}
                              {purchase.type === 'purchase_order' && purchase.relatedInvoiceId && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const relatedInvoice = purchases.find(p => p.id === purchase.relatedInvoiceId);
                                    if (relatedInvoice) {
                                      setSelectedPurchase(relatedInvoice);
                                      setIsViewMode(true);
                                      setFormData({
                                        name: relatedInvoice.name || '',
                                        supplierId: relatedInvoice.supplierId,
                                        date: relatedInvoice.date,
                                        dueDate: relatedInvoice.dueDate,
                                        items: relatedInvoice.items,
                                      });
                                      setIsModalOpen(true);
                                    }
                                  }}
                                  className="h-6 px-2 text-[10px] text-primary hover:text-primary hover:bg-primary/10"
                                >
                                  <FileText className="h-3 w-3 mr-1" />
                                  {language === 'fr' ? 'Voir Facture' : 'View Invoice'}
                                </Button>
                              )}
                              {/* Show related purchase order link for invoices */}
                              {purchase.type === 'invoice' && purchase.relatedPurchaseOrderId && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    const relatedPO = purchases.find(p => p.id === purchase.relatedPurchaseOrderId);
                                    if (relatedPO) {
                                      setSelectedPurchase(relatedPO);
                                      setIsViewMode(true);
                                      setFormData({
                                        name: relatedPO.name || '',
                                        supplierId: relatedPO.supplierId,
                                        date: relatedPO.date,
                                        dueDate: relatedPO.dueDate,
                                        items: relatedPO.items,
                                      });
                                      setIsModalOpen(true);
                                    }
                                  }}
                                  className="h-6 px-2 text-[10px] text-primary hover:text-primary hover:bg-primary/10"
                                >
                                  <ShoppingCart className="h-3 w-3 mr-1" />
                                  {language === 'fr' ? 'Voir BC' : 'View PO'}
                                </Button>
                              )}
                            </div>
                          </td>
                          <td className="px-8 py-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setSelectedPurchase(purchase);
                                  setIsViewMode(true);
                                  setFormData({
                                    name: purchase.name || '',
                                    supplierId: purchase.supplierId,
                                    date: purchase.date,
                                    dueDate: purchase.dueDate,
                                    items: purchase.items,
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
                                onClick={() => handlePrint(purchase)}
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
                                      setSelectedPurchase(purchase);
                                      setIsViewMode(false);
                                      setFormData({
                                        name: purchase.name || '',
                                        supplierId: purchase.supplierId,
                                        date: purchase.date,
                                        dueDate: purchase.dueDate,
                                        items: purchase.items,
                                      });
                                      setIsModalOpen(true);
                                    }}
                                    className="rounded-xl p-3 focus:bg-primary/5 cursor-pointer text-primary"
                                  >
                                    <Eye className="h-4 w-4 mr-3" />
                                    <span className="font-bold text-xs tracking-tight">{language === 'fr' ? 'Modifier' : 'Edit'}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleDelete(purchase.id)}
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
                    {filteredPurchases.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-8 py-24 text-center">
                          <div className="flex flex-col items-center gap-4">
                            <div className="w-20 h-20 rounded-[2rem] bg-muted/30 flex items-center justify-center border border-dashed border-border">
                              <ShoppingBag className="h-10 w-10 text-muted-foreground/40" />
                            </div>
                            <p className="text-lg font-bold text-muted-foreground">{language === 'fr' ? 'Aucun achat trouvé' : 'No purchases found'}</p>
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

      {/* Create/Edit Purchase Modal */}
      <Dialog open={isModalOpen} onOpenChange={(open) => {
        setIsModalOpen(open);
        if (!open) {
          setIsViewMode(false);
          setSelectedPurchase(null);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[95vh] flex flex-col bg-card text-foreground border-border shadow-2xl rounded-[2rem] p-0 overflow-hidden">
          <div className="p-8 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
            <div>
              <DialogTitle className="text-xl font-bold tracking-tight">
                {isViewMode
                  ? (language === 'fr' ? `Détails ${getPageTitle().toLowerCase()}` : `${getPageTitle()} Details`)
                  : selectedPurchase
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
                    setSelectedPurchase(null);
                  }} className="rounded-xl font-bold h-11 px-6">
                    {t('close')}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => {
                    setIsModalOpen(false);
                    setIsViewMode(false);
                    setSelectedPurchase(null);
                  }} className="rounded-xl font-bold h-11 px-6">{t('cancel')}</Button>
                  <Button onClick={handleSubmit} className="rounded-xl bg-primary text-primary-foreground font-bold h-11 px-8 shadow-lg shadow-primary/20" disabled={!formData.supplierId}>{t('save')}</Button>
                </>
              )}
            </div>
          </div>

          <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('documentName')}</Label>
              <Input
                placeholder={language === 'fr' ? 'Ex: Achat Matériel, Commande Fournisseur...' : 'Ex: Material Purchase, Supplier Order...'}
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
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('supplier')}</Label>
                <Select value={formData.supplierId} onValueChange={(value) => setFormData({ ...formData, supplierId: value })} disabled={isViewMode}>
                  <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-border">
                    <SelectValue placeholder={t('supplier')} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-border bg-card shadow-2xl">
                    {suppliers.map(supplier => (
                      <SelectItem key={supplier.id} value={supplier.id} className="rounded-lg">{supplier.companyName}</SelectItem>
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
                        {warehouseProducts
                          .filter(p => p.warehouse === selectedWarehouse)
                          .map(product => (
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
        <DialogContent className="max-w-4xl bg-white text-black p-0 overflow-hidden rounded-[28px] border border-gray-100 shadow-xl">
          <style>{`
            @media print {
              body {
                background: #f5f5f5;
              }
              #purchase-print {
                padding: 24mm !important;
                background: #ffffff;
              }
              .print-page {
                box-shadow: none !important;
                border: none !important;
                width: 210mm;
                min-height: 297mm;
                margin: 0 auto;
              }
            }
          `}</style>
          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-8 py-4 flex items-center justify-between border-b border-gray-100 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 border border-primary/15 flex items-center justify-center">
                <Printer className="h-5 w-5 text-primary" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="font-bold text-gray-900">{t('print')}</span>
                <span className="text-xs text-gray-500 font-semibold">{language === 'fr' ? 'Aperçu avant impression' : 'Print preview'}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => setIsPrintModalOpen(false)} className="rounded-xl text-gray-800 border-gray-200 hover:bg-gray-100">
                {t('cancel')}
              </Button>
              <Button variant="outline" onClick={() => window.print()} className="rounded-xl text-gray-800 border-gray-200 hover:bg-gray-100 flex items-center gap-2">
                <FileDown className="h-4 w-4" />
                {language === 'fr' ? 'Télécharger PDF' : 'Download PDF'}
              </Button>
              <Button onClick={() => window.print()} className="rounded-xl bg-primary text-primary-foreground font-bold px-8 shadow-lg shadow-primary/15 hover:shadow-primary/25">
                <Printer className="h-4 w-4 mr-2" />
                {t('print')}
              </Button>
            </div>
          </div>

          <div className="max-h-[80vh] overflow-y-auto p-12 bg-white custom-scrollbar" id="purchase-print">
            {selectedPurchase && (
              <div className="bg-white print-page mx-auto">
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
                        {selectedPurchase?.type === 'purchase_order' ? (language === 'fr' ? 'BON DE COMMANDE' : 'PURCHASE ORDER') :
                          selectedPurchase?.type === 'delivery_note' ? (language === 'fr' ? 'BON DE LIVRAISON' : 'DELIVERY NOTE') :
                            selectedPurchase?.type === 'invoice' ? (language === 'fr' ? 'FACTURE' : 'INVOICE') :
                              (language === 'fr' ? 'RELEVÉ' : 'STATEMENT')}
                      </h2>
                    </div>
                    <p className="text-lg font-bold text-gray-900 mb-1">{selectedPurchase?.number || 'N/A'}</p>
                    {selectedPurchase?.name && <p className="text-sm font-bold text-gray-400 italic mb-2">{selectedPurchase.name}</p>}
                    <p className="text-sm text-gray-500 font-bold uppercase tracking-wider">Date: {selectedPurchase?.date ? new Date(selectedPurchase.date).toLocaleDateString('fr-MA') : 'N/A'}</p>
                  </div>
                </div>

                {/* Supplier Info Card */}
                <div className="mb-12 grid grid-cols-2 gap-8">
                  <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">{t('supplier')}</p>
                    {(() => {
                      const supplier = suppliers.find(s => s.id === selectedPurchase?.supplierId);
                      return supplier ? (
                        <div className="space-y-1">
                          <p className="text-lg font-bold text-gray-900">{supplier.companyName || 'N/A'}</p>
                          <p className="text-sm text-gray-600 font-bold">ICE: {supplier.ice || 'N/A'}</p>
                          <div className="text-sm text-gray-500 font-medium pt-2">
                            {supplier.address && <p>{supplier.address}</p>}
                            {supplier.city && <p>{supplier.city}</p>}
                            {supplier.phone && <p className="pt-1">Tel: {supplier.phone}</p>}
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500">Supplier not found</p>
                      );
                    })()}
                  </div>
                  <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col justify-end">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('dueDate')}</span>
                        <span className="font-bold text-gray-900">{selectedPurchase?.dueDate ? new Date(selectedPurchase.dueDate).toLocaleDateString('fr-MA') : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('status')}</span>
                        <span className="font-bold text-primary uppercase text-[10px] px-2 py-0.5 bg-primary/10 rounded-md">{selectedPurchase?.status ? t(selectedPurchase.status) : 'N/A'}</span>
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
                      {selectedPurchase?.items?.map(item => (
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
                      <span className="font-bold text-gray-900">{formatCurrency(selectedPurchase?.subtotal || 0)}</span>
                    </div>
                    <div className="flex justify-between text-sm px-2">
                      <span className="font-bold text-gray-400 uppercase tracking-wider text-[10px]">{t('vat')} ({selectedPurchase?.vatRate || 0}%)</span>
                      <span className="font-bold text-gray-900">{formatCurrency(selectedPurchase?.vatAmount || 0)}</span>
                    </div>
                    <div className="flex justify-between items-center bg-gray-900 text-white p-4 rounded-xl">
                      <span className="font-bold uppercase tracking-wider text-[10px]">{t('total')}</span>
                      <span className="text-lg font-bold">{formatCurrency(selectedPurchase?.total || 0)}</span>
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
      <AlertDialog open={deletePurchaseId !== null} onOpenChange={(open) => !open && setDeletePurchaseId(null)}>
        <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-destructive">
              {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {language === 'fr'
                ? 'Êtes-vous sûr de vouloir supprimer cet achat ? Cette action est irréversible.'
                : 'Are you sure you want to delete this purchase? This action cannot be undone.'}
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
