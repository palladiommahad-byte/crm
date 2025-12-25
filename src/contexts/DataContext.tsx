/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { productsAPI, clientsAPI, suppliersAPI, invoicesAPI, stockMovementsAPI, warehouseCategoriesAPI, warehouseProductsAPI } from '@/services/api';
import { toast } from 'sonner';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  unitPrice: number;
  purchasePrice: number;
  alertThreshold: number;
}

export type StockMovementType = 'IN' | 'OUT' | 'ADJUST';

export interface StockMovement {
  id: string;
  productId?: string;
  warehouseProductId?: string;
  type: StockMovementType;
  quantity: number; // For ADJUST, this is the new absolute quantity; for IN/OUT this is delta.
  reason?: string;
  reference?: string;
  createdAt: string;
}

export interface Client {
  id: string;
  companyName: string;
  ice: string;
  ifNumber: string;
  tpNumber: string;
  rcNumber: string;
  cnssNumber: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  logo: string | null;
}

export interface InvoiceItem {
  id: string;
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export type DocumentType = 'invoice' | 'estimate' | 'purchase_order' | 'delivery_note';

export interface Invoice {
  id: string;
  type: DocumentType;
  number: string;
  name?: string;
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

export type WarehouseType = 'marrakech' | 'agadir' | 'ouarzazate';

export const warehouses: { id: WarehouseType; label: string }[] = [
  { id: 'marrakech', label: 'Marrakech' },
  { id: 'agadir', label: 'Agadir' },
  { id: 'ouarzazate', label: 'Ouarzazate' },
];

export interface WarehouseCategory {
  id: string;
  name: string;
  warehouse: WarehouseType;
  createdAt: string;
}

export interface WarehouseProduct {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  warehouse: WarehouseType;
  quantity: number;
  unitPrice: number;
  purchasePrice: number;
  alertThreshold: number;
  createdAt: string;
}

interface DataContextType {
  products: Product[];
  loadingProducts: boolean;
  clients: Client[];
  loadingClients: boolean;
  suppliers: Client[];
  loadingSuppliers: boolean;
  invoices: Invoice[];
  loadingInvoices: boolean;
  movements: StockMovement[];
  loadingMovements: boolean;
  warehouseProducts: WarehouseProduct[];
  loadingWarehouseProducts: boolean;
  warehouseCategories: WarehouseCategory[];
  loadingWarehouseCategories: boolean;
  addProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  addClient: (client: Omit<Client, 'id'>) => Promise<void>;
  updateClient: (id: string, client: Partial<Client>) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  addSupplier: (supplier: Omit<Client, 'id'>) => Promise<void>;
  updateSupplier: (id: string, supplier: Partial<Client>) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  addInvoice: (invoice: Omit<Invoice, 'id'> & { id?: string }) => Promise<void>;
  updateInvoice: (id: string, invoice: Partial<Invoice>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  // Warehouse
  addWarehouseProduct: (product: Omit<WarehouseProduct, 'id' | 'createdAt'>) => Promise<void>;
  updateWarehouseProduct: (id: string, product: Partial<WarehouseProduct>) => Promise<void>;
  deleteWarehouseProduct: (id: string) => Promise<void>;
  addWarehouseCategory: (category: Omit<WarehouseCategory, 'id' | 'createdAt'>) => Promise<void>;
  deleteWarehouseCategory: (id: string) => Promise<void>;
  addStockMovement: (movement: Omit<StockMovement, 'id' | 'createdAt'>) => Promise<void>;
  warehouses: { id: WarehouseType; label: string }[];
}

const defaultProducts: Product[] = [
  { id: '1', name: 'Ordinateur Portable HP', sku: 'HP-LAP-001', category: 'Informatique', quantity: 15, unitPrice: 8500, purchasePrice: 6800, alertThreshold: 5 },
  { id: '2', name: 'Imprimante Canon', sku: 'CAN-PRT-002', category: 'Informatique', quantity: 3, unitPrice: 2200, purchasePrice: 1800, alertThreshold: 5 },
  { id: '3', name: 'Bureau Executive', sku: 'BUR-EXE-003', category: 'Mobilier', quantity: 8, unitPrice: 4500, purchasePrice: 3200, alertThreshold: 3 },
  { id: '4', name: 'Chaise Ergonomique', sku: 'CHR-ERG-004', category: 'Mobilier', quantity: 25, unitPrice: 1800, purchasePrice: 1200, alertThreshold: 10 },
  { id: '5', name: 'Écran 27" Dell', sku: 'DEL-MON-005', category: 'Informatique', quantity: 0, unitPrice: 3200, purchasePrice: 2500, alertThreshold: 5 },
];

const defaultClients: Client[] = [
  { id: '1', companyName: 'Atlas Industries SARL', ice: '001234567000001', ifNumber: '12345678', tpNumber: '12345678', rcNumber: '98765', cnssNumber: '1234567890', email: 'contact@atlas.ma', phone: '+212 522 111 222', address: '45 Rue des Oliviers', city: 'Casablanca', logo: null },
  { id: '2', companyName: 'Marrakech Trading SA', ice: '001234567000002', ifNumber: '23456789', tpNumber: '23456789', rcNumber: '87654', cnssNumber: '2345678901', email: 'info@marrakech-trading.ma', phone: '+212 524 333 444', address: '12 Avenue Hassan II', city: 'Marrakech', logo: null },
  { id: '3', companyName: 'Fès Tech Solutions', ice: '001234567000003', ifNumber: '34567890', tpNumber: '34567890', rcNumber: '76543', cnssNumber: '3456789012', email: 'contact@festech.ma', phone: '+212 535 555 666', address: '78 Boulevard Mohammed V', city: 'Fès', logo: null },
];

const defaultSuppliers: Client[] = [
  { id: 's1', companyName: 'Tech Supply Morocco', ice: '002345678000001', ifNumber: '45678901', tpNumber: '45678901', rcNumber: '65432', cnssNumber: '4567890123', email: 'contact@techsupply.ma', phone: '+212 522 777 888', address: '100 Boulevard Zerktouni', city: 'Casablanca', logo: null },
  { id: 's2', companyName: 'Office Equipment Co', ice: '002345678000002', ifNumber: '56789012', tpNumber: '56789012', rcNumber: '54321', cnssNumber: '5678901234', email: 'info@officeequip.ma', phone: '+212 524 999 000', address: '25 Avenue Mohammed VI', city: 'Rabat', logo: null },
];

const defaultInvoices: Invoice[] = [
  { id: '1', type: 'invoice', number: 'FAC-2025-001', clientId: '1', date: '2025-01-10', dueDate: '2025-02-10', items: [{ id: '1', description: 'Ordinateur Portable HP', quantity: 2, unitPrice: 8500 }], subtotal: 17000, vatRate: 20, vatAmount: 3400, total: 20400, status: 'paid' },
  { id: '2', type: 'invoice', number: 'FAC-2025-002', clientId: '2', date: '2025-01-15', dueDate: '2025-02-15', items: [{ id: '1', description: 'Bureau Executive', quantity: 3, unitPrice: 4500 }, { id: '2', description: 'Chaise Ergonomique', quantity: 6, unitPrice: 1800 }], subtotal: 24300, vatRate: 20, vatAmount: 4860, total: 29160, status: 'pending' },
];

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [clients, setClients] = useState<Client[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);

  const [suppliers, setSuppliers] = useState<Client[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(true);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);

  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(true);

  const [warehouseCategories, setWarehouseCategories] = useState<WarehouseCategory[]>([]);
  const [loadingWarehouseCategories, setLoadingWarehouseCategories] = useState(true);

  const [warehouseProducts, setWarehouseProducts] = useState<WarehouseProduct[]>([]);
  const [loadingWarehouseProducts, setLoadingWarehouseProducts] = useState(true);

  // Load all data from API on mount
  useEffect(() => {
    loadProducts();
    loadClients();
    loadSuppliers();
    loadInvoices();
    loadMovements();
    loadWarehouseCategories();
    loadWarehouseProducts();
  }, []);

  const loadProducts = async () => {
    try {
      setLoadingProducts(true);
      const data = await productsAPI.getAll();
      const converted = data.map((p: any) => ({ ...p, id: String(p.id) }));
      setProducts(converted);
    } catch (error) {
      console.error('Failed to load products:', error);
      toast.error('Failed to load products from server');
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  const loadClients = async () => {
    try {
      setLoadingClients(true);
      const data = await clientsAPI.getAll();
      const converted = data.map((c: any) => ({ ...c, id: String(c.id) }));
      setClients(converted);
    } catch (error) {
      console.error('Failed to load clients:', error);
      toast.error('Failed to load clients from server');
      setClients([]);
    } finally {
      setLoadingClients(false);
    }
  };

  const loadSuppliers = async () => {
    try {
      setLoadingSuppliers(true);
      const data = await suppliersAPI.getAll();
      const converted = data.map((s: any) => ({ ...s, id: String(s.id) }));
      setSuppliers(converted);
    } catch (error) {
      console.error('Failed to load suppliers:', error);
      toast.error('Failed to load suppliers from server');
      setSuppliers([]);
    } finally {
      setLoadingSuppliers(false);
    }
  };

  const loadInvoices = async () => {
    try {
      setLoadingInvoices(true);
      const data = await invoicesAPI.getAll();
      const converted = data.map((i: any) => ({ ...i, id: String(i.id) }));
      setInvoices(converted);
    } catch (error) {
      console.error('Failed to load invoices:', error);
      toast.error('Failed to load invoices from server');
      setInvoices([]);
    } finally {
      setLoadingInvoices(false);
    }
  };

  const loadMovements = async () => {
    try {
      setLoadingMovements(true);
      const data = await stockMovementsAPI.getAll();
      const converted = data.map((m: any) => ({ ...m, id: String(m.id), productId: String(m.productId) }));
      setMovements(converted);
    } catch (error) {
      console.error('Failed to load stock movements:', error);
      toast.error('Failed to load stock movements from server');
      setMovements([]);
    } finally {
      setLoadingMovements(false);
    }
  };

  const loadWarehouseCategories = async () => {
    try {
      setLoadingWarehouseCategories(true);
      const data = await warehouseCategoriesAPI.getAll();
      const converted = data.map((c: any) => ({ ...c, id: String(c.id) }));
      setWarehouseCategories(converted);
    } catch (error) {
      console.error('Failed to load warehouse categories:', error);
      toast.error('Failed to load warehouse categories from server');
      setWarehouseCategories([]);
    } finally {
      setLoadingWarehouseCategories(false);
    }
  };

  const loadWarehouseProducts = async () => {
    try {
      setLoadingWarehouseProducts(true);
      const data = await warehouseProductsAPI.getAll();
      const converted = data.map((p: any) => ({ ...p, id: String(p.id), categoryId: String(p.categoryId), productId: p.productId ? String(p.productId) : undefined }));
      setWarehouseProducts(converted);
    } catch (error) {
      console.error('Failed to load warehouse products:', error);
      toast.error('Failed to load warehouse products from server');
      setWarehouseProducts([]);
    } finally {
      setLoadingWarehouseProducts(false);
    }
  };

  const addProduct = async (product: Omit<Product, 'id'>) => {
    try {
      const created = await productsAPI.create(product);
      const converted = { ...created, id: String(created.id) };
      setProducts(prev => [...prev, converted]);
      toast.success('Product added successfully');
    } catch (error) {
      console.error('Failed to add product:', error);
      toast.error('Failed to add product');
      throw error;
    }
  };

  const updateProduct = async (id: string, product: Partial<Product>) => {
    try {
      const updated = await productsAPI.update(Number(id), product);
      const converted = { ...updated, id: String(updated.id) };
      setProducts(prev => prev.map(p => p.id === id ? converted : p));
      toast.success('Product updated successfully');
    } catch (error) {
      console.error('Failed to update product:', error);
      toast.error('Failed to update product');
      throw error;
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await productsAPI.delete(Number(id));
      setProducts(prev => prev.filter(p => p.id !== id));
      toast.success('Product deleted successfully');
    } catch (error) {
      console.error('Failed to delete product:', error);
      toast.error('Failed to delete product');
      throw error;
    }
  };

  const addClient = async (client: Omit<Client, 'id'>) => {
    try {
      const created = await clientsAPI.create(client);
      const converted = { ...created, id: String(created.id) };
      setClients(prev => [...prev, converted]);
      toast.success('Client added successfully');
    } catch (error) {
      console.error('Failed to add client:', error);
      toast.error('Failed to add client');
      throw error;
    }
  };

  const updateClient = async (id: string, client: Partial<Client>) => {
    try {
      const updated = await clientsAPI.update(Number(id), client);
      const converted = { ...updated, id: String(updated.id) };
      setClients(prev => prev.map(c => c.id === id ? converted : c));
      toast.success('Client updated successfully');
    } catch (error) {
      console.error('Failed to update client:', error);
      toast.error('Failed to update client');
      throw error;
    }
  };

  const deleteClient = async (id: string) => {
    try {
      await clientsAPI.delete(Number(id));
      setClients(prev => prev.filter(c => c.id !== id));
      toast.success('Client deleted successfully');
    } catch (error) {
      console.error('Failed to delete client:', error);
      toast.error('Failed to delete client');
      throw error;
    }
  };

  const addSupplier = async (supplier: Omit<Client, 'id'>) => {
    try {
      const created = await suppliersAPI.create(supplier);
      const converted = { ...created, id: String(created.id) };
      setSuppliers(prev => [...prev, converted]);
      toast.success('Supplier added successfully');
    } catch (error) {
      console.error('Failed to add supplier:', error);
      toast.error('Failed to add supplier');
      throw error;
    }
  };

  const updateSupplier = async (id: string, supplier: Partial<Client>) => {
    try {
      const updated = await suppliersAPI.update(Number(id), supplier);
      const converted = { ...updated, id: String(updated.id) };
      setSuppliers(prev => prev.map(s => s.id === id ? converted : s));
      toast.success('Supplier updated successfully');
    } catch (error) {
      console.error('Failed to update supplier:', error);
      toast.error('Failed to update supplier');
      throw error;
    }
  };

  const deleteSupplier = async (id: string) => {
    try {
      await suppliersAPI.delete(Number(id));
      setSuppliers(prev => prev.filter(s => s.id !== id));
      toast.success('Supplier deleted successfully');
    } catch (error) {
      console.error('Failed to delete supplier:', error);
      toast.error('Failed to delete supplier');
      throw error;
    }
  };

  const addInvoice = async (invoice: Omit<Invoice, 'id'> & { id?: string }) => {
    try {
      const created = await invoicesAPI.create(invoice);
      const converted = { ...created, id: String(created.id) };
      setInvoices(prev => [...prev, converted]);
      toast.success('Invoice added successfully');
    } catch (error) {
      console.error('Failed to add invoice:', error);
      toast.error('Failed to add invoice');
      throw error;
    }
  };

  const updateInvoice = async (id: string, invoice: Partial<Invoice>) => {
    try {
      const updated = await invoicesAPI.update(Number(id), invoice);
      const converted = { ...updated, id: String(updated.id) };
      setInvoices(prev => prev.map(i => i.id === id ? converted : i));
      toast.success('Invoice updated successfully');
    } catch (error) {
      console.error('Failed to update invoice:', error);
      toast.error('Failed to update invoice');
      throw error;
    }
  };

  const deleteInvoice = async (id: string) => {
    try {
      await invoicesAPI.delete(Number(id));
      setInvoices(prev => prev.filter(i => i.id !== id));
      toast.success('Invoice deleted successfully');
    } catch (error) {
      console.error('Failed to delete invoice:', error);
      toast.error('Failed to delete invoice');
      throw error;
    }
  };

  // Warehouse Functions
  const addWarehouseProduct = async (product: Omit<WarehouseProduct, 'id' | 'createdAt'>) => {
    try {
      const created = await warehouseProductsAPI.create(product);
      const converted = { ...created, id: String(created.id), categoryId: String(created.categoryId), productId: created.productId ? String(created.productId) : undefined };
      setWarehouseProducts(prev => [...prev, converted]);
      toast.success('Warehouse product added successfully');
    } catch (error) {
      console.error('Failed to add warehouse product:', error);
      toast.error('Failed to add warehouse product');
      throw error;
    }
  };

  const updateWarehouseProduct = async (id: string, product: Partial<WarehouseProduct>) => {
    try {
      // Convert categoryId/productId to numeric if present for backend
      const data: any = { ...product };
      if (data.categoryId) data.categoryId = Number(data.categoryId);
      if (data.productId) data.productId = Number(data.productId);

      const updated = await warehouseProductsAPI.update(Number(id), data);
      const converted = { ...updated, id: String(updated.id), categoryId: String(updated.categoryId), productId: updated.productId ? String(updated.productId) : undefined };
      setWarehouseProducts(prev => prev.map(p => p.id === id ? converted : p));
      toast.success('Warehouse product updated successfully');
    } catch (error) {
      console.error('Failed to update warehouse product:', error);
      toast.error('Failed to update warehouse product');
      throw error;
    }
  };

  const deleteWarehouseProduct = async (id: string) => {
    try {
      await warehouseProductsAPI.delete(Number(id));
      setWarehouseProducts(prev => prev.filter(p => p.id !== id));
      toast.success('Warehouse product deleted successfully');
    } catch (error) {
      console.error('Failed to delete warehouse product:', error);
      toast.error('Failed to delete warehouse product');
      throw error;
    }
  };

  const addWarehouseCategory = async (category: Omit<WarehouseCategory, 'id' | 'createdAt'>) => {
    try {
      const created = await warehouseCategoriesAPI.create(category);
      const converted = { ...created, id: String(created.id) };
      setWarehouseCategories(prev => [...prev, converted]);
      toast.success('Warehouse category added successfully');
    } catch (error) {
      console.error('Failed to add warehouse category:', error);
      toast.error('Failed to add warehouse category');
      throw error;
    }
  };

  const deleteWarehouseCategory = async (id: string) => {
    try {
      await warehouseCategoriesAPI.delete(Number(id));
      setWarehouseCategories(prev => prev.filter(c => c.id !== id));
      toast.success('Warehouse category deleted successfully');
    } catch (error) {
      console.error('Failed to delete warehouse category:', error);
      toast.error('Failed to delete warehouse category');
      throw error;
    }
  };

  const addStockMovement = async (movement: Omit<StockMovement, 'id' | 'createdAt'>) => {
    try {
      const created = await stockMovementsAPI.create(movement);
      const converted = { ...created, id: String(created.id) };
      setMovements(prev => [...prev, converted]);

      // Reload products to get updated quantities from backend
      await Promise.all([
        loadProducts(),
        loadWarehouseProducts()
      ]);

      toast.success('Stock movement recorded successfully');
    } catch (error) {
      console.error('Failed to add stock movement:', error);
      toast.error('Failed to record stock movement');
      throw error;
    }
  };

  return (
    <DataContext.Provider value={{
      products, loadingProducts,
      clients, loadingClients,
      suppliers, loadingSuppliers,
      invoices, loadingInvoices,
      movements, loadingMovements,
      warehouseProducts, loadingWarehouseProducts,
      warehouseCategories, loadingWarehouseCategories,
      addProduct, updateProduct, deleteProduct,
      addClient, updateClient, deleteClient,
      addSupplier, updateSupplier, deleteSupplier,
      addInvoice, updateInvoice, deleteInvoice, addStockMovement,
      addWarehouseProduct, updateWarehouseProduct, deleteWarehouseProduct,
      addWarehouseCategory, deleteWarehouseCategory,
      warehouses,
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
