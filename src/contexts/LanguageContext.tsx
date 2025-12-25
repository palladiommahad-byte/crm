/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';

type Language = 'en' | 'fr';

interface Translations {
  [key: string]: {
    en: string;
    fr: string;
    ar?: string;
  };
}

const translations: Translations = {
  // Navigation
  dashboard: { en: 'Dashboard', fr: 'Tableau de bord', ar: 'لوحة التحكم' },
  inventory: { en: 'Inventory', fr: 'Inventaire', ar: 'المخزون' },
  crm: { en: 'CRM', fr: 'CRM', ar: 'إدارة العملاء' },
  invoicing: { en: 'Invoicing', fr: 'Facturation', ar: 'الفوترة' },
  purchases: { en: 'Purchases', fr: 'Achats', ar: 'المشتريات' },
  sales: { en: 'Sales', fr: 'Ventes', ar: 'المبيعات' },
  stockTracking: { en: 'Stock Tracking', fr: 'Suivi de stock', ar: 'تتبع المخزون' },
  taxReports: { en: 'Reports', fr: 'Rapports', ar: 'التقارير' },
  settings: { en: 'Settings', fr: 'Paramètres', ar: 'الإعدادات' },
  logout: { en: 'Logout', fr: 'Déconnexion', ar: 'تسجيل الخروج' },

  // Dashboard
  revenue: { en: 'Revenue', fr: 'Chiffre d\'Affaires', ar: 'الإيرادات' },
  stockStatus: { en: 'Stock Status', fr: 'État du Stock', ar: 'حالة المخزون' },
  upcomingTaxes: { en: 'Upcoming Taxes', fr: 'Impôts à Venir', ar: 'الضرائب القادمة' },
  totalRevenue: { en: 'Total Revenue', fr: 'Revenu Total', ar: 'إجمالي الإيرادات' },
  pendingInvoices: { en: 'Pending Invoices', fr: 'Factures en Attente', ar: 'فواتير معلّقة' },
  lowStockItems: { en: 'Low Stock Items', fr: 'Articles en Rupture', ar: 'عناصر منخفضة المخزون' },
  activeClients: { en: 'Active Clients', fr: 'Clients Actifs', ar: 'العملاء النشطون' },
  totalProducts: { en: 'Total Products', fr: 'Total Produits', ar: 'إجمالي المنتجات' },
  paidInvoices: { en: 'Paid Invoices', fr: 'Factures Payées', ar: 'فواتير مدفوعة' },
  inventoryValue: { en: 'Inventory Value', fr: 'Valeur du Stock', ar: 'قيمة المخزون' },
  thisMonth: { en: 'This Month', fr: 'Ce Mois', ar: 'هذا الشهر' },
  avgOrderValue: { en: 'Avg Order Value', fr: 'Panier Moyen', ar: 'متوسط قيمة الطلب' },

  // Documents
  documents: { en: 'Documents', fr: 'Documents', ar: 'المستندات' },
  generateDocument: { en: 'Generate Document', fr: 'Générer Document', ar: 'إنشاء مستند' },
  estimateInvoice: { en: 'Estimate', fr: 'Devis', ar: 'تبيان' },
  purchaseOrder: { en: 'Purchase Order', fr: 'Bon de Commande', ar: 'طلب شراء' },
  deliveryNote: { en: 'Delivery Note', fr: 'Bon de Livraison', ar: 'وصل تسليم' },
  quickActions: { en: 'Quick Actions', fr: 'Actions Rapides', ar: 'إجراءات سريعة' },
  createEstimate: { en: 'Create Estimate', fr: 'Créer un Devis', ar: 'إنشاء تبيان' },
  createPurchaseOrder: { en: 'Create Purchase Order', fr: 'Créer Bon de Commande', ar: 'إنشاء طلب شراء' },
  createDeliveryNote: { en: 'Create Delivery Note', fr: 'Créer Bon de Livraison', ar: 'إنشاء وصل تسليم' },
  documentNumber: { en: 'Document #', fr: 'Document N°', ar: 'رقم المستند' },
  documentName: { en: 'Document Name', fr: 'Nom du document', ar: 'اسم المستند' },
  validUntil: { en: 'Valid Until', fr: 'Valide Jusqu\'au' },
  supplier: { en: 'Supplier', fr: 'Fournisseur', ar: 'المورد' },
  recipient: { en: 'Recipient', fr: 'Destinataire' },
  notes: { en: 'Notes', fr: 'Notes' },
  createPurchase: { en: 'Create Purchase', fr: 'Créer Achat', ar: 'إنشاء شراء' },
  createSale: { en: 'Create Sale', fr: 'Créer Vente', ar: 'إنشاء بيع' },
  creditNote: { en: 'Credit Note', fr: 'Avoir', ar: 'إشعار دائن' },
  close: { en: 'Close', fr: 'Fermer', ar: 'إغلاق' },
  recentDocuments: { en: 'Recent Documents', fr: 'Documents Récents' },
  noDocuments: { en: 'No documents yet', fr: 'Aucun document' },
  documentCreated: { en: 'Document created successfully', fr: 'Document créé avec succès' },
  overview: { en: 'Overview', fr: 'Aperçu' },
  performance: { en: 'Performance', fr: 'Performance' },

  // Inventory
  products: { en: 'Products', fr: 'Produits', ar: 'المنتجات' },
  addProduct: { en: 'Add Product', fr: 'Ajouter Produit', ar: 'إضافة منتج' },
  editProduct: { en: 'Edit Product', fr: 'Modifier Produit', ar: 'تعديل منتج' },
  productName: { en: 'Product Name', fr: 'Nom du Produit', ar: 'اسم المنتج' },
  sku: { en: 'SKU', fr: 'Référence', ar: 'رمز المنتج (SKU)' },
  category: { en: 'Category', fr: 'Catégorie', ar: 'الفئة' },
  quantity: { en: 'Quantity', fr: 'Quantité', ar: 'الكمية' },
  unitPrice: { en: 'Unit Price', fr: 'Prix Unitaire', ar: 'سعر الوحدة' },
  purchasePrice: { en: 'Purchase Price', fr: 'Prix d\'Achat', ar: 'سعر الشراء' },
  stockAlert: { en: 'Stock Alert', fr: 'Alerte Stock', ar: 'تنبيه المخزون' },
  lowStock: { en: 'Low Stock', fr: 'Stock Faible', ar: 'مخزون منخفض' },
  inStock: { en: 'In Stock', fr: 'En Stock', ar: 'متوفر' },
  outOfStock: { en: 'Out of Stock', fr: 'Rupture', ar: 'غير متوفر' },

  // CRM
  clients: { en: 'Clients', fr: 'Clients', ar: 'العملاء' },
  addClient: { en: 'Add Client', fr: 'Ajouter Client', ar: 'إضافة عميل' },
  editClient: { en: 'Edit Client', fr: 'Modifier Client', ar: 'تعديل عميل' },
  companyName: { en: 'Company Name', fr: 'Raison Sociale', ar: 'اسم الشركة' },
  ice: { en: 'ICE', fr: 'ICE', ar: 'الرقم الموحد للمقاولة (ICE)' },
  email: { en: 'Email', fr: 'Email', ar: 'البريد الإلكتروني' },
  phone: { en: 'Phone', fr: 'Téléphone', ar: 'الهاتف' },
  address: { en: 'Address', fr: 'Adresse', ar: 'العنوان' },
  city: { en: 'City', fr: 'Ville', ar: 'المدينة' },

  // Invoicing
  invoices: { en: 'Invoices', fr: 'Factures', ar: 'الفواتير' },
  createInvoice: { en: 'Create Invoice', fr: 'Créer Facture', ar: 'إنشاء فاتورة' },
  invoiceNumber: { en: 'Invoice #', fr: 'Facture N°', ar: 'رقم الفاتورة' },
  client: { en: 'Client', fr: 'Client', ar: 'العميل' },
  date: { en: 'Date', fr: 'Date', ar: 'التاريخ' },
  dueDate: { en: 'Due Date', fr: 'Date d\'Échéance', ar: 'تاريخ الاستحقاق' },
  subtotal: { en: 'Subtotal', fr: 'Sous-total', ar: 'المجموع الفرعي' },
  vat: { en: 'VAT', fr: 'TVA', ar: 'ضريبة القيمة المضافة' },
  total: { en: 'Total', fr: 'Total', ar: 'الإجمالي' },
  status: { en: 'Status', fr: 'Statut', ar: 'الحالة' },
  paid: { en: 'Paid', fr: 'Payée', ar: 'مدفوعة' },
  pending: { en: 'Pending', fr: 'En Attente', ar: 'معلّقة' },
  overdue: { en: 'Overdue', fr: 'En Retard', ar: 'متأخرة' },
  addItem: { en: 'Add Item', fr: 'Ajouter Article', ar: 'إضافة بند' },
  description: { en: 'Description', fr: 'Description', ar: 'الوصف' },
  amount: { en: 'Amount', fr: 'Montant', ar: 'المبلغ' },
  print: { en: 'Print', fr: 'Imprimer', ar: 'طباعة' },

  // Tax Reports
  corporateTax: { en: 'Corporate Tax (IS)', fr: 'Impôt sur les Sociétés (IS)' },
  taxableProfit: { en: 'Taxable Profit', fr: 'Bénéfice Imposable' },
  estimatedTax: { en: 'Estimated Tax', fr: 'Impôt Estimé' },
  taxBracket: { en: 'Tax Bracket', fr: 'Tranche d\'Imposition' },
  exportExcel: { en: 'Export to Excel', fr: 'Exporter vers Excel' },

  // Settings
  taxConfiguration: { en: 'Tax Configuration', fr: 'Configuration Fiscale', ar: 'إعدادات الضريبة' },
  defaultVatRate: { en: 'Default VAT Rate', fr: 'Taux TVA par Défaut', ar: 'نسبة الضريبة الافتراضية' },
  companyInfo: { en: 'Company Info', fr: 'Info Entreprise', ar: 'معلومات الشركة' },
  companyLogo: { en: 'Company Logo', fr: 'Logo Entreprise', ar: 'شعار الشركة' },
  ifNumber: { en: 'IF Number', fr: 'Numéro IF' },
  rcNumber: { en: 'RC Number', fr: 'Numéro RC' },
  cnssNumber: { en: 'CNSS Number', fr: 'Numéro CNSS' },
  save: { en: 'Save', fr: 'Enregistrer' },
  cancel: { en: 'Cancel', fr: 'Annuler' },
  delete: { en: 'Delete', fr: 'Supprimer' },

  // Common
  search: { en: 'Search...', fr: 'Rechercher...', ar: 'بحث...' },
  actions: { en: 'Actions', fr: 'Actions', ar: 'إجراءات' },
  noData: { en: 'No data available', fr: 'Aucune donnée disponible', ar: 'لا توجد بيانات متاحة' },
  loading: { en: 'Loading...', fr: 'Chargement...', ar: 'جاري التحميل...' },
  success: { en: 'Success', fr: 'Succès', ar: 'تم بنجاح' },
  error: { en: 'Error', fr: 'Erreur', ar: 'خطأ' },
  confirm: { en: 'Confirm', fr: 'Confirmer', ar: 'تأكيد' },

  // Roles
  roleAdmin: { en: 'Admin', fr: 'Administrateur', ar: 'مسؤول' },
  roleSales: { en: 'Sales', fr: 'Commercial', ar: 'مندوب مبيعات' },
  roleWarehouse: { en: 'Warehouse', fr: 'Magasinier', ar: 'مسؤول مخزون' },
  roleAccountant: { en: 'Accountant', fr: 'Comptable', ar: 'محاسب' },
  selectRole: { en: 'Select Role', fr: 'Sélectionner Rôle', ar: 'اختر الدور' },
  welcome: { en: 'Welcome', fr: 'Bienvenue', ar: 'مرحباً' },
  loginAs: { en: 'Login as', fr: 'Se connecter en tant que', ar: 'تسجيل الدخول بصلاحية' },

  // Messages
  productAdded: { en: 'Product added successfully', fr: 'Produit ajouté avec succès', ar: 'تمت إضافة المنتج بنجاح' },
  productUpdated: { en: 'Product updated successfully', fr: 'Produit mis à jour avec succès', ar: 'تم تحديث المنتج بنجاح' },
  productDeleted: { en: 'Product deleted successfully', fr: 'Produit supprimé avec succès', ar: 'تم حذف المنتج بنجاح' },
  clientAdded: { en: 'Client added successfully', fr: 'Client ajouté avec succès', ar: 'تمت إضافة العميل بنجاح' },
  clientUpdated: { en: 'Client updated successfully', fr: 'Client mis à jour avec succès', ar: 'تم تحديث بيانات العميل بنجاح' },
  clientDeleted: { en: 'Client deleted successfully', fr: 'Client supprimé avec succès', ar: 'تم حذف العميل بنجاح' },
  invoiceCreated: { en: 'Invoice created successfully', fr: 'Facture créée avec succès', ar: 'تم إنشاء الفاتورة بنجاح' },
  settingsSaved: { en: 'Settings saved successfully', fr: 'Paramètres enregistrés avec succès', ar: 'تم حفظ الإعدادات بنجاح' },
  accessDenied: { en: 'Access denied', fr: 'Accès refusé', ar: 'الدخول مرفوض' },
  iceRequired: { en: 'ICE is required', fr: 'ICE est obligatoire', ar: 'رقم ICE إلزامي' },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language | string) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    // Migrate Arabic to French if it exists
    if (saved === 'ar') {
      localStorage.setItem('language', 'fr');
      return 'fr';
    }
    return (saved === 'en' || saved === 'fr') ? (saved as Language) : 'fr';
  });

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.dir = 'ltr'; // Always LTR for French and English
  }, [language]);

  const t = (key: string): string => {
    const translation = translations[key];
    if (!translation) return key;
    return translation[language];
  };

  const handleSetLanguage = (lang: Language | string) => {
    // Only allow 'en' or 'fr', default to 'fr' if invalid
    if (lang === 'en' || lang === 'fr') {
      setLanguage(lang as Language);
    } else {
      setLanguage('fr');
    }
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
