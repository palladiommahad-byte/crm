import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useData, Client } from '@/contexts/DataContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Search, Edit2, Trash2, Building2, Mail, Phone, MapPin, Upload, Image, Trash, Users, TrendingUp, DollarSign, Activity, Truck } from 'lucide-react';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';

export const CRMPage = () => {
  const { t, language } = useLanguage();
  const location = useLocation();
  const {
    clients,
    suppliers,
    addClient,
    updateClient,
    deleteClient,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    loadingClients,
    loadingSuppliers
  } = useData();
  const [activeTab, setActiveTab] = useState<'clients' | 'suppliers'>('clients');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [deleteClientId, setDeleteClientId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    companyName: '',
    ice: '',
    ifNumber: '',
    tpNumber: '',
    rcNumber: '',
    cnssNumber: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    logo: null as string | null,
  });
  const [errors, setErrors] = useState<{ ice?: string }>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentList = activeTab === 'clients' ? clients : suppliers;

  const filteredClients = currentList.filter(c => {
    const searchLower = search.toLowerCase();
    return (
      (c.companyName?.toLowerCase() || '').includes(searchLower) ||
      (c.ice || '').includes(search) ||
      (c.city?.toLowerCase() || '').includes(searchLower)
    );
  });

  const handleOpenModal = useCallback((client?: Client) => {
    setErrors({});
    if (client) {
      setEditingClient(client);
      setFormData({
        companyName: client.companyName,
        ice: client.ice,
        ifNumber: client.ifNumber || '',
        tpNumber: client.tpNumber || '',
        rcNumber: client.rcNumber || '',
        cnssNumber: client.cnssNumber || '',
        email: client.email,
        phone: client.phone,
        address: client.address,
        city: client.city,
        logo: client.logo || null,
      });
    } else {
      setEditingClient(null);
      setFormData({
        companyName: '',
        ice: '',
        ifNumber: '',
        tpNumber: '',
        rcNumber: '',
        cnssNumber: '',
        email: '',
        phone: '',
        address: '',
        city: '',
        logo: null,
      });
    }
    setIsModalOpen(true);
  }, []);

  useEffect(() => {
    const state = location.state as { clientId?: string } | null;
    if (state?.clientId) {
      const client = clients.find(c => c.id === state.clientId);
      if (client) {
        handleOpenModal(client);
        // Clear state to avoid reopening on refresh
        window.history.replaceState({}, document.title);
      }
    }
  }, [location.state, clients, handleOpenModal]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error(language === 'fr' ? 'Le fichier est trop volumineux (max 2MB)' : 'File is too large (max 2MB)');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setFormData(prev => ({ ...prev, logo: base64 }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setFormData(prev => ({ ...prev, logo: null }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = () => {
    if (!formData.ice.trim()) {
      setErrors({ ice: t('iceRequired') });
      toast.error(t('iceRequired'));
      return;
    }

    if (activeTab === 'clients') {
      if (editingClient) {
        updateClient(editingClient.id, formData);
        toast.success(t('clientUpdated'));
      } else {
        addClient(formData);
        toast.success(t('clientAdded'));
      }
    } else {
      if (editingClient) {
        updateSupplier(editingClient.id, formData);
        toast.success(language === 'fr' ? 'Fournisseur modifié' : 'Supplier updated');
      } else {
        addSupplier(formData);
        toast.success(language === 'fr' ? 'Fournisseur ajouté' : 'Supplier added');
      }
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setDeleteClientId(id);
  };

  const handleDeleteConfirm = () => {
    if (deleteClientId) {
      if (activeTab === 'clients') {
        deleteClient(deleteClientId);
        toast.success(t('clientDeleted'));
      } else {
        deleteSupplier(deleteClientId);
        toast.success(language === 'fr' ? 'Fournisseur supprimé' : 'Supplier deleted');
      }
      setDeleteClientId(null);
    }
  };

  // Calculate summary stats
  const { invoices } = useData();
  const totalItems = currentList.length;
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const activeThisMonth = currentList.filter(item => {
    if (!invoices || invoices.length === 0) return false;
    return invoices.some(inv => {
      if (!inv || !inv.date) return false;
      const invDate = new Date(inv.date);
      return inv.clientId === item.id &&
        invDate.getMonth() === currentMonth &&
        invDate.getFullYear() === currentYear;
    });
  }).length;
  const totalRevenue = (invoices || []).reduce((sum, inv) => sum + (inv?.total || 0), 0);
  const avgOrderValue = invoices && invoices.length > 0 ? totalRevenue / invoices.length : 0;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const isLoading = activeTab === 'clients' ? loadingClients : loadingSuppliers;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">
          {activeTab === 'clients'
            ? (language === 'fr' ? 'Chargement des clients...' : 'Loading clients...')
            : (language === 'fr' ? 'Chargement des fournisseurs...' : 'Loading suppliers...')
          }
        </p>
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
                <Users className="h-7 w-7 text-primary" />
              </div>
              {t('crm')}
            </h1>
            <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary/40 animate-pulse" />
              {totalItems} {activeTab === 'clients' ? t('clients').toLowerCase() : (language === 'fr' ? 'fournisseurs' : 'suppliers')} {language === 'fr' ? 'au total' : 'in total'}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative group flex-1 min-w-[300px]">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                placeholder={t('search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-12 pl-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 font-medium transition-all w-full"
              />
            </div>
            <Button
              onClick={() => handleOpenModal()}
              className="h-12 px-8 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3"
            >
              <Plus className="h-5 w-5 stroke-[3]" />
              {activeTab === 'clients' ? t('addClient') : (language === 'fr' ? 'Ajouter Fournisseur' : 'Add Supplier')}
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(value) => {
          setActiveTab(value as 'clients' | 'suppliers');
          setSearch('');
          setEditingClient(null);
          setDeleteClientId(null);
        }} className="w-full">
          <TabsList className="bg-muted/50 p-1.5 rounded-2xl border border-border h-14 mb-6">
            <TabsTrigger
              value="clients"
              className="rounded-xl px-6 lg:px-8 h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-lg data-[state=active]:border data-[state=active]:border-primary/20 font-bold transition-all duration-300 flex items-center gap-2 text-sm"
            >
              <Users className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{t('clients')}</span>
            </TabsTrigger>
            <TabsTrigger
              value="suppliers"
              className="rounded-xl px-6 lg:px-8 h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-lg data-[state=active]:border data-[state=active]:border-primary/20 font-bold transition-all duration-300 flex items-center gap-2 text-sm"
            >
              <Truck className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">{t('supplier')}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Stats Summary Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { title: activeTab === 'clients' ? (language === 'fr' ? 'Total Clients' : 'Total Clients') : (language === 'fr' ? 'Total Fournisseurs' : 'Total Suppliers'), value: totalItems.toString(), icon: Users, color: 'primary' },
            { title: language === 'fr' ? 'Actifs ce mois' : 'Active This Month', value: activeThisMonth.toString(), icon: Activity, color: 'emerald' },
            { title: language === 'fr' ? 'Revenu Moyen' : 'Avg. Order', value: formatCurrency(avgOrderValue), icon: DollarSign, color: 'amber' },
            { title: language === 'fr' ? 'Croissance' : 'Growth', value: '+12%', icon: TrendingUp, color: 'blue' },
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

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {filteredClients.map((client) => (
            <Card key={client.id} className="group glass-panel rounded-[2rem] border border-border bg-card shadow-xl hover:border-primary/30 transition-all duration-500 overflow-hidden relative">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

              <CardHeader className="p-8 pb-4">
                <div className="flex items-start justify-between mb-6">
                  <div className="w-20 h-20 rounded-[2rem] bg-muted/50 flex items-center justify-center border border-border/50 shadow-inner group-hover:bg-card transition-all duration-500 group-hover:scale-110 overflow-hidden">
                    {client.logo ? (
                      <img src={client.logo} alt={client.companyName} className="w-full h-full object-cover" />
                    ) : (
                      <Building2 className="h-10 w-10 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenModal(client)}
                      className="w-10 h-10 rounded-xl hover:bg-primary/10 hover:text-primary transition-all"
                    >
                      <Edit2 className="h-5 w-5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(client.id)}
                      className="w-10 h-10 rounded-xl hover:bg-rose-500/10 hover:text-rose-500 transition-all"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-foreground tracking-tight group-hover:text-primary transition-colors mb-1">{client.companyName}</h3>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider bg-muted/50 inline-block px-2 py-0.5 rounded">ICE: {client.ice}</p>
                </div>
              </CardHeader>

              <CardContent className="p-8 pt-4 space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors group/item">
                    <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center border border-border/50 group-hover/item:border-primary/30 transition-all">
                      <Mail className="h-4 w-4 text-primary/60" />
                    </div>
                    <span className="text-sm font-medium">{client.email}</span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors group/item">
                    <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center border border-border/50 group-hover/item:border-primary/30 transition-all">
                      <Phone className="h-4 w-4 text-primary/60" />
                    </div>
                    <span className="text-sm font-medium">{client.phone}</span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors group/item">
                    <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center border border-border/50 group-hover/item:border-primary/30 transition-all">
                      <MapPin className="h-4 w-4 text-primary/60" />
                    </div>
                    <span className="text-sm font-medium truncate">{client.city}</span>
                  </div>
                </div>

                <div className="pt-6 border-t border-border/50 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Dernière Facture' : 'Last Invoice'}</p>
                    <p className="text-sm font-bold text-foreground">
                      {(() => {
                        if (!invoices || invoices.length === 0) return language === 'fr' ? 'Aucune' : 'None';
                        const clientInvoices = invoices.filter(inv => inv && inv.clientId === client.id);
                        if (clientInvoices.length === 0) return language === 'fr' ? 'Aucune' : 'None';
                        const sorted = clientInvoices.sort((a, b) => {
                          const dateA = a.date ? new Date(a.date).getTime() : 0;
                          const dateB = b.date ? new Date(b.date).getTime() : 0;
                          return dateB - dateA;
                        });
                        if (sorted[0]?.date) {
                          return new Date(sorted[0].date).toLocaleDateString();
                        }
                        return language === 'fr' ? 'Aucune' : 'None';
                      })()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{language === 'fr' ? 'Chiffre d\'Affaires' : 'Total Spent'}</p>
                    <p className="text-base font-bold text-primary">
                      {formatCurrency((invoices || []).filter(inv => inv && inv.clientId === client.id).reduce((sum, inv) => sum + (inv?.total || 0), 0))}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {filteredClients.length === 0 && (
            <div className="col-span-full py-24 text-center">
              <div className="w-24 h-24 rounded-[2.5rem] bg-muted/30 flex items-center justify-center mx-auto mb-6 border border-dashed border-border shadow-inner">
                {activeTab === 'clients' ? <Users className="h-12 w-12 text-muted-foreground/40" /> : <Truck className="h-12 w-12 text-muted-foreground/40" />}
              </div>
              <h3 className="text-xl font-bold text-foreground tracking-tight mb-2">
                {activeTab === 'clients'
                  ? (language === 'fr' ? 'Aucun client trouvé' : 'No clients found')
                  : (language === 'fr' ? 'Aucun fournisseur trouvé' : 'No suppliers found')
                }
              </h3>
              <p className="text-muted-foreground font-medium mb-8">
                {activeTab === 'clients'
                  ? (language === 'fr' ? 'Commencez par ajouter un nouveau client à votre base de données.' : 'Start by adding a new client to your database.')
                  : (language === 'fr' ? 'Commencez par ajouter un nouveau fournisseur à votre base de données.' : 'Start by adding a new supplier to your database.')
                }
              </p>
              <Button onClick={() => handleOpenModal()} className="rounded-2xl h-12 px-8 font-bold">
                <Plus className="h-5 w-5 mr-2 stroke-[3]" />
                {activeTab === 'clients' ? t('addClient') : (language === 'fr' ? 'Ajouter Fournisseur' : 'Add Supplier')}
              </Button>
            </div>
          )}
        </div>

        {/* Create/Edit Modal */}
        <Dialog open={isModalOpen} onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) {
            setEditingClient(null);
            setErrors({});
            setFormData({
              companyName: '',
              ice: '',
              ifNumber: '',
              tpNumber: '',
              rcNumber: '',
              cnssNumber: '',
              email: '',
              phone: '',
              address: '',
              city: '',
              logo: null,
            });
          }
        }}>
          <DialogContent className="max-w-4xl max-h-[95vh] flex flex-col bg-card text-foreground border-border shadow-2xl rounded-[2rem] p-0 overflow-hidden">
            <div className="p-8 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <DialogTitle className="text-xl font-bold tracking-tight">
                  {activeTab === 'clients'
                    ? (editingClient ? t('editClient') : t('addClient'))
                    : (editingClient ? (language === 'fr' ? 'Modifier Fournisseur' : 'Edit Supplier') : (language === 'fr' ? 'Ajouter Fournisseur' : 'Add Supplier'))
                  }
                </DialogTitle>
                <p className="text-sm text-muted-foreground mt-1 font-medium">
                  {editingClient
                    ? (language === 'fr' ? `Modifier les informations de ${editingClient.companyName}` : `Edit information for ${editingClient.companyName}`)
                    : (activeTab === 'clients'
                      ? (language === 'fr' ? 'Remplissez les informations pour créer un nouveau client' : 'Fill in the information to create a new client')
                      : (language === 'fr' ? 'Remplissez les informations pour créer un nouveau fournisseur' : 'Fill in the information to create a new supplier'))
                  }
                </p>
              </div>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setIsModalOpen(false)} className="rounded-xl font-bold h-11 px-6">{t('cancel')}</Button>
                <Button onClick={handleSubmit} className="rounded-xl bg-primary text-primary-foreground font-bold h-11 px-8 shadow-lg shadow-primary/20">{t('save')}</Button>
              </div>
            </div>

            <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar">
              {/* Logo Upload Section */}
              <div className="flex flex-col items-center justify-center p-8 bg-muted/20 rounded-[2rem] border border-dashed border-border group hover:border-primary/30 transition-all">
                <div className="relative">
                  <div className="w-32 h-32 rounded-[2.5rem] bg-card border-2 border-border flex items-center justify-center overflow-hidden shadow-xl group-hover:scale-105 transition-transform duration-500">
                    {formData.logo ? (
                      <img src={formData.logo} alt="Logo preview" className="w-full h-full object-cover" />
                    ) : (
                      <Image className="h-12 w-12 text-muted-foreground/40" />
                    )}
                  </div>
                  <div className="absolute -bottom-2 -right-2 flex gap-2">
                    <Button
                      variant="secondary"
                      size="icon"
                      className="w-10 h-10 rounded-xl shadow-lg"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-5 w-5" />
                    </Button>
                    {formData.logo && (
                      <Button
                        variant="destructive"
                        size="icon"
                        className="w-10 h-10 rounded-xl shadow-lg"
                        onClick={handleRemoveLogo}
                      >
                        <Trash className="h-5 w-5" />
                      </Button>
                    )}
                  </div>
                </div>
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload} />
                <p className="mt-4 text-xs font-bold text-muted-foreground uppercase tracking-wider">Logo de l'entreprise (Max 2MB)</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('companyName')} *</Label>
                    <Input
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                      className="h-12 rounded-2xl bg-muted/50 border-border focus:ring-primary/20 text-lg font-bold"
                      placeholder="Nom officiel de l'entreprise"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('ice')} *</Label>
                      <Input
                        value={formData.ice}
                        onChange={(e) => setFormData({ ...formData, ice: e.target.value })}
                        className={cn("h-11 rounded-xl bg-muted/50 border-border", errors.ice && "border-rose-500 focus:ring-rose-500/20")}
                        placeholder="001234567..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'N° IF' : 'IF Number'}</Label>
                      <Input
                        value={formData.ifNumber}
                        onChange={(e) => setFormData({ ...formData, ifNumber: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'N° RC' : 'RC Number'}</Label>
                      <Input
                        value={formData.rcNumber}
                        onChange={(e) => setFormData({ ...formData, rcNumber: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'N° CNSS' : 'CNSS Number'}</Label>
                      <Input
                        value={formData.cnssNumber}
                        onChange={(e) => setFormData({ ...formData, cnssNumber: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('email')}</Label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="h-11 pl-11 rounded-xl bg-muted/50 border-border"
                        placeholder="contact@entreprise.com"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('phone')}</Label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="h-11 pl-11 rounded-xl bg-muted/50 border-border"
                        placeholder="+212 6..."
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('city')}</Label>
                    <Input
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="h-11 rounded-xl bg-muted/50 border-border"
                      placeholder="Ex: Casablanca"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('address')}</Label>
                    <Input
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="h-11 rounded-xl bg-muted/50 border-border"
                      placeholder="Adresse complète"
                    />
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete Client/Supplier Confirmation */}
        <AlertDialog open={deleteClientId !== null} onOpenChange={(open) => !open && setDeleteClientId(null)}>
          <AlertDialogContent className="rounded-3xl border-border bg-card shadow-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-xl font-bold text-destructive">
                {language === 'fr' ? 'Confirmer la suppression' : 'Confirm Deletion'}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-base">
                {language === 'fr'
                  ? (activeTab === 'clients'
                    ? 'Êtes-vous sûr de vouloir supprimer ce client ? Cette action est irréversible.'
                    : 'Êtes-vous sûr de vouloir supprimer ce fournisseur ? Cette action est irréversible.')
                  : (activeTab === 'clients'
                    ? 'Are you sure you want to delete this client? This action cannot be undone.'
                    : 'Are you sure you want to delete this supplier? This action cannot be undone.')
                }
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
    </React.Fragment>
  );
};
