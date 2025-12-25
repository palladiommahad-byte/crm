import { useState, useRef, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, Receipt, Save, Upload, Palette, Image, RotateCcw, Trash2, Check, Globe, Shield, ArrowRight } from 'lucide-react';
import { cn } from "@/lib/utils";
import { getProfile, updateProfileAvatar } from '@/services/user';
import { toast } from 'sonner';

const colorPresets = [
  { name: 'Ocean Blue', primary: '221 83% 53%', accent: '199 89% 48%', background: '210 40% 98%' },
  { name: 'Emerald Fresh', primary: '142 76% 36%', accent: '160 84% 39%', background: '150 15% 97%' },
  { name: 'Royal Purple', primary: '263 70% 50%', accent: '280 60% 55%', background: '270 10% 98%' },
  { name: 'Sunset Orange', primary: '24 100% 50%', accent: '16 80% 60%', background: '40 25% 97%' },
  { name: 'Modern Slate', primary: '215 20% 35%', accent: '220 60% 50%', background: '220 10% 98%' },
  { name: 'Rose Pink', primary: '330 81% 60%', accent: '340 82% 67%', background: '330 15% 98%' },
];

export const SettingsPage = () => {
  const { t, language } = useLanguage();
  const { user, permissions } = useAuth();
  const { settings, updateSettings, updateLogo, updateBrandColors } = useSettings();
  const [formData, setFormData] = useState(settings);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const profileInputRef = useRef<HTMLInputElement>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);

  const handleSave = () => {
    updateSettings(formData);
    toast.success(t('settingsSaved'));
  };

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
        updateLogo(base64);
        setFormData(prev => ({ ...prev, logo: base64 }));
        toast.success(language === 'fr' ? 'Logo mis à jour' : 'Logo updated');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    updateLogo(null);
    setFormData(prev => ({ ...prev, logo: null }));
    if (fileInputRef.current) fileInputRef.current.value = '';
    toast.success(language === 'fr' ? 'Logo supprimé' : 'Logo removed');
  };

  useEffect(() => {
    const load = async () => {
      const profile = await getProfile();
      setProfileImage(profile.avatarUrl || null);
    };
    load();
  }, []);

  const handleProfileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error(language === 'fr' ? 'Image trop volumineuse (max 2MB)' : 'Image too large (max 2MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      const updated = await updateProfileAvatar(base64);
      setProfileImage(updated.avatarUrl);
      toast.success(language === 'fr' ? 'Photo de profil mise à jour' : 'Profile photo updated');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveProfileImage = () => {
    updateProfileAvatar(null);
    setProfileImage(null);
    if (profileInputRef.current) profileInputRef.current.value = '';
    toast.success(language === 'fr' ? 'Photo de profil supprimée' : 'Profile photo removed');
  };

  const handleColorPreset = (preset: typeof colorPresets[0]) => {
    updateBrandColors(preset);
    setFormData(prev => ({
      ...prev,
      brandColors: { primary: preset.primary, accent: preset.accent, background: preset.background },
    }));
    toast.success(language === 'fr' ? `Thème "${preset.name}" appliqué` : `"${preset.name}" theme applied`);
  };

  const handleResetColors = () => {
    const defaultColors = colorPresets[0];
    updateBrandColors(defaultColors);
    setFormData(prev => ({
      ...prev,
      brandColors: { primary: defaultColors.primary, accent: defaultColors.accent, background: defaultColors.background },
    }));
    toast.success(language === 'fr' ? 'Couleurs réinitialisées' : 'Colors reset to default');
  };

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
              <Palette className="h-7 w-7 text-primary" />
            </div>
            {t('settings')}
          </h1>
          <p className="text-muted-foreground mt-2 font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary/40 animate-pulse" />
            {language === 'fr' ? 'Personnalisez votre expérience Atlas' : 'Customize your Atlas experience'}
          </p>
        </div>

        <Button
          onClick={handleSave}
          className="h-12 px-8 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3"
        >
          <Save className="h-5 w-5 stroke-[3]" />
          {t('save')}
        </Button>
      </div>

      <Tabs defaultValue="company" className="w-full">
        <div className="glass-panel rounded-[2rem] border border-border bg-card shadow-2xl overflow-hidden relative group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-30" />

          <div className="border-b border-border bg-muted/20 px-8 py-4">
            <TabsList className="bg-muted/50 p-1.5 rounded-2xl border border-border h-14 w-full md:w-auto">
              {[
                { value: 'company', label: language === 'fr' ? 'Entreprise' : 'Company', icon: Building2 },
                { value: 'branding', label: language === 'fr' ? 'Marque' : 'Branding', icon: Palette },
                { value: 'tax', label: language === 'fr' ? 'Fiscal' : 'Tax', icon: Receipt },
                { value: 'account', label: language === 'fr' ? 'Compte' : 'Account', icon: Shield },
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
          </div>

          <div className="p-8">
            <TabsContent value="company" className="mt-0 space-y-8 outline-none">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('companyName')}</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="h-12 rounded-xl bg-muted/50 border-border focus:ring-primary/20 text-lg font-bold"
                      placeholder="Ex: Atlas Business Suite"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('ice')}</Label>
                      <Input
                        value={formData.ice}
                        onChange={(e) => setFormData({ ...formData, ice: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                        placeholder="001234567..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('ifNumber')}</Label>
                      <Input
                        value={formData.ifNumber}
                        onChange={(e) => setFormData({ ...formData, ifNumber: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                        placeholder="12345678"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('rcNumber')}</Label>
                      <Input
                        value={formData.rcNumber}
                        onChange={(e) => setFormData({ ...formData, rcNumber: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                        placeholder="98765"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('cnssNumber')}</Label>
                      <Input
                        value={formData.cnssNumber}
                        onChange={(e) => setFormData({ ...formData, cnssNumber: e.target.value })}
                        className="h-11 rounded-xl bg-muted/50 border-border"
                        placeholder="1234567890"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('email')}</Label>
                    <div className="relative">
                      <Globe className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="h-11 pl-11 rounded-xl bg-muted/50 border-border"
                        placeholder="contact@atlas.com"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('phone')}</Label>
                    <Input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="h-11 rounded-xl bg-muted/50 border-border"
                      placeholder="+212 5..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('address')}</Label>
                    <Input
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="h-11 rounded-xl bg-muted/50 border-border"
                      placeholder="123 Avenue Mohamed V"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{t('city')}</Label>
                    <Input
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="h-11 rounded-xl bg-muted/50 border-border"
                      placeholder="Marrakech"
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="branding" className="mt-0 space-y-12 outline-none">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Logo Section */}
                <div className="space-y-6">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Logo de l'Entreprise</Label>
                  <div className="flex flex-col items-center justify-center p-12 bg-muted/20 rounded-[3rem] border border-dashed border-border group hover:border-primary/30 transition-all duration-500">
                    <div className="relative">
                      <div className="w-48 h-48 rounded-[3.5rem] bg-card border-2 border-border flex items-center justify-center overflow-hidden shadow-2xl group-hover:scale-105 transition-transform duration-500">
                        {formData.logo ? (
                          <img src={formData.logo} alt="Logo" className="w-full h-full object-contain p-4" />
                        ) : (
                          <Image className="h-16 w-16 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="absolute -bottom-4 -right-4 flex gap-3">
                        <Button
                          variant="secondary"
                          size="icon"
                          className="w-12 h-12 rounded-2xl shadow-xl hover:scale-110 transition-transform"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-6 w-6" />
                        </Button>
                        {formData.logo && (
                          <Button
                            variant="destructive"
                            size="icon"
                            className="w-12 h-12 rounded-2xl shadow-xl hover:scale-110 transition-transform"
                            onClick={handleRemoveLogo}
                          >
                            <Trash2 className="h-6 w-6" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload} />
                    <p className="mt-8 text-xs font-bold text-muted-foreground uppercase tracking-wider">Format PNG ou JPG, Max 2MB</p>
                  </div>
                </div>

                {/* Colors Section */}
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Couleurs de la Marque</Label>
                    <Button variant="ghost" size="sm" onClick={handleResetColors} className="text-xs font-bold gap-2">
                      <RotateCcw className="h-3 w-3" /> {language === 'fr' ? 'Réinitialiser' : 'Reset'}
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {colorPresets.map((preset) => (
                      <button
                        key={preset.name}
                        onClick={() => handleColorPreset(preset)}
                        className={cn(
                          "group p-4 rounded-[2rem] border-2 transition-all duration-300 flex flex-col items-center gap-3",
                          formData.brandColors?.primary === preset.primary ? "border-primary bg-primary/5 shadow-lg" : "border-border hover:border-primary/30"
                        )}
                      >
                        <div className="flex -space-x-2">
                          <div className="w-8 h-8 rounded-full border-2 border-card" style={{ backgroundColor: `hsl(${preset.primary})` }} />
                          <div className="w-8 h-8 rounded-full border-2 border-card" style={{ backgroundColor: `hsl(${preset.accent})` }} />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-tight text-foreground">{preset.name}</span>
                        {formData.brandColors?.primary === preset.primary && (
                          <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                            <Check className="h-3 w-3 text-primary-foreground stroke-[4]" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="tax" className="mt-0 space-y-8 outline-none">
              <div className="max-w-2xl">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                    <Receipt className="h-7 w-7 text-amber-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground tracking-tight">{language === 'fr' ? 'Paramètres Fiscaux' : 'Tax Settings'}</h2>
                    <p className="text-sm text-muted-foreground font-medium">{language === 'fr' ? 'Configurez vos taux de TVA et options fiscales' : 'Configure your VAT rates and tax options'}</p>
                  </div>
                </div>

                <div className="space-y-6 bg-muted/20 rounded-[2rem] border border-border p-8">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center mb-1">
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">{language === 'fr' ? 'Taux de TVA Standard' : 'Standard VAT Rate'}</Label>
                      <span className="text-2xl font-bold text-primary">{formData.vatRate}%</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="0"
                        max="30"
                        step="1"
                        value={formData.vatRate}
                        onChange={(e) => setFormData({ ...formData, vatRate: parseInt(e.target.value) || 0 })}
                        className="flex-1 accent-primary"
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-2 mt-4">
                      {[0, 7, 10, 20].map((rate) => (
                        <Button
                          key={rate}
                          variant={formData.vatRate === rate ? "default" : "outline"}
                          onClick={() => setFormData({ ...formData, vatRate: rate })}
                          className="rounded-xl font-bold h-10"
                        >
                          {rate}%
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6 border-t border-border space-y-4">
                    <div className="flex items-center justify-between p-4 bg-card rounded-2xl border border-border shadow-sm">
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-foreground">{language === 'fr' ? 'Afficher la TVA par article' : 'Show VAT per item'}</p>
                        <p className="text-xs text-muted-foreground">{language === 'fr' ? 'Afficher le détail de la taxe pour chaque produit' : 'Show tax details for each individual product'}</p>
                      </div>
                      <div className="w-12 h-6 rounded-full bg-primary/20 relative cursor-pointer">
                        <div className="absolute right-1 top-1 w-4 h-4 rounded-full bg-primary shadow-sm" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="account" className="mt-0 outline-none">
              <div className="max-w-4xl mx-auto space-y-8">
                {/* Profile Card */}
                <div className="glass-panel p-8 rounded-[2.5rem] border border-border bg-card shadow-xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity duration-500">
                    <Shield className="h-40 w-40 text-primary" />
                  </div>

                  <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
                    <div className="relative group/avatar">
                      <div className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-primary/20 to-accent/20 border-4 border-card flex items-center justify-center overflow-hidden shadow-2xl transition-transform duration-500 group-hover/avatar:scale-105">
                        {profileImage ? (
                          <img src={profileImage} alt={user?.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-2xl font-bold text-primary">{(user?.name || user?.email || 'A').charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <button
                        onClick={() => profileInputRef.current?.click()}
                        className="absolute -bottom-2 -right-2 w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-xl hover:scale-110 transition-transform"
                      >
                        <Upload className="h-5 w-5" />
                      </button>
                      <input type="file" ref={profileInputRef} className="hidden" accept="image/*" onChange={handleProfileUpload} />
                    </div>

                    <div className="flex-1 text-center md:text-left space-y-2">
                      <h2 className="text-xl font-bold text-foreground tracking-tight">{user?.name || (language === 'fr' ? 'Utilisateur connecté' : 'Signed-in user')}</h2>
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                        <span className="px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider shadow-lg shadow-primary/20">{user?.role ? t('role' + user.role.charAt(0).toUpperCase() + user.role.slice(1)) : language === 'fr' ? 'Aucun rôle' : 'No role'}</span>
                        <span className="px-4 py-1.5 rounded-full bg-muted text-muted-foreground text-[10px] font-bold uppercase tracking-wider border border-border">{user?.email}</span>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      {profileImage && (
                        <Button variant="ghost" onClick={handleRemoveProfileImage} className="rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50 font-bold h-11 px-6">
                          <Trash2 className="h-4 w-4 mr-2" /> {language === 'fr' ? 'Supprimer' : 'Remove'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Account Settings Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="glass-panel p-8 rounded-[2rem] border border-border bg-card shadow-lg space-y-6">
                    <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-4 w-4 text-primary" />
                      </div>
                      Informations Personnelles
                    </h3>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Prénom</Label>
                          <Input defaultValue={user?.name?.split(' ')[0]} className="h-11 rounded-xl bg-muted/50 border-border" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Nom</Label>
                          <Input defaultValue={user?.name?.split(' ')[1]} className="h-11 rounded-xl bg-muted/50 border-border" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Email Professionnel</Label>
                        <Input defaultValue={user?.email} className="h-11 rounded-xl bg-muted/50 border-border" />
                      </div>
                    </div>
                  </div>

                  <div className="glass-panel p-8 rounded-[2rem] border border-border bg-card shadow-lg space-y-6">
                    <h3 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-rose-500/10 flex items-center justify-center">
                        <Shield className="h-4 w-4 text-rose-600" />
                      </div>
                      Sécurité du Compte
                    </h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Nouveau mot de passe</Label>
                        <Input type="password" placeholder="••••••••" className="h-11 rounded-xl bg-muted/50 border-border" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Confirmer</Label>
                        <Input type="password" placeholder="••••••••" className="h-11 rounded-xl bg-muted/50 border-border" />
                      </div>
                      <Button className="w-full h-11 rounded-xl font-bold gap-2 mt-2">
                        <RotateCcw className="h-4 w-4" /> Mettre à jour le mot de passe
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  );
};
