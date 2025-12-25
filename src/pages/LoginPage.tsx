import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Shield, TrendingUp, Warehouse, Calculator, Globe } from 'lucide-react';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { settings } = useSettings();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const appName = settings.name || 'Atlas Business Suite';
  const brandInitials = (settings.name || 'AB')
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const role = await login(email, password);
      setLoading(false);

      if (!role) {
        setError(language === 'fr' ? 'Identifiants invalides' : 'Invalid credentials');
        return;
      }

      if (role === 'warehouse') {
        navigate('/inventory');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setLoading(false);
      setError(language === 'fr' ? 'Erreur de connexion' : 'Connection error');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-background">
      {/* Cinematic Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.08] via-background to-accent/[0.08] animate-pulse-glow" />
        <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[80%] rounded-full bg-primary/[0.05] blur-[120px] animate-slide-up" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[80%] h-[80%] rounded-full bg-accent/[0.05] blur-[120px] animate-slide-up delay-1000" />
      </div>

      <div className="absolute top-8 right-8 z-20">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setLanguage(language === 'en' ? 'fr' : 'en')}
          className="h-10 px-6 rounded-full border-border bg-card/50 hover:bg-muted backdrop-blur-xl shadow-lg transition-all duration-300 flex items-center gap-3 group"
        >
          <Globe className="h-4 w-4 text-primary group-hover:rotate-12 transition-transform" />
          <span className="font-bold text-[10px] tracking-widest uppercase">
            {language === 'en' ? 'Français' : 'English'}
          </span>
        </Button>
      </div>

      <div className="w-full max-w-lg z-10 animate-fade-in">
        <div className="text-center mb-12 space-y-6">
          <div className="relative inline-flex items-center justify-center">
            <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full scale-150 animate-pulse" />
            <div className="relative w-24 h-24 rounded-[2.5rem] bg-card flex items-center justify-center shadow-2xl border border-primary/20 overflow-hidden group hover:scale-105 transition-transform duration-500">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              {settings.logo ? (
                <img src={settings.logo} alt="Logo" className="w-full h-full object-contain p-4" />
              ) : (
                <span className="text-primary text-2xl font-bold tracking-tighter">{brandInitials}</span>
              )}
            </div>
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground mb-3 tracking-tighter uppercase">{appName}</h1>
            <p className="text-lg text-muted-foreground font-medium max-w-sm mx-auto leading-relaxed">
              {language === 'fr'
                ? 'La suite de gestion premium pour votre entreprise'
                : 'Premium management suite for your business'}
            </p>
          </div>
        </div>

        <Card className="glass-panel border-border bg-card/40 backdrop-blur-3xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.2)] rounded-[2.5rem] overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary via-accent to-primary opacity-50" />

          <CardHeader className="space-y-3 p-10 pb-0 text-center">
            <CardTitle className="text-xl font-bold text-foreground tracking-tight uppercase">
              {language === 'fr' ? 'Connexion' : 'Welcome Back'}
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground font-medium">
              {language === 'fr'
                ? 'Accédez à votre espace de travail sécurisé'
                : 'Access your secure business workspace'}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-10">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground ml-1" htmlFor="email">{t('email')}</Label>
                <div className="relative group/input">
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-12 bg-muted/20 border-border focus:ring-primary/20 rounded-xl px-4 font-bold transition-all text-foreground"
                    placeholder="admin@atlas.local"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground ml-1" htmlFor="password">{language === 'fr' ? 'Mot de passe' : 'Password'}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-12 bg-muted/20 border-border focus:ring-primary/20 rounded-xl px-4 font-bold transition-all text-foreground"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 animate-in fade-in zoom-in-95">
                  <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  <p className="text-xs font-bold text-rose-600 uppercase tracking-wide">{error}</p>
                </div>
              )}

              <Button
                type="submit"
                className="w-full h-14 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-lg rounded-2xl shadow-xl shadow-primary/20 hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-300 mt-2"
                disabled={loading}
              >
                {loading
                  ? (language === 'fr' ? 'Authentification...' : 'Authorizing...')
                  : (language === 'fr' ? 'Se connecter' : 'Authorize Access')}
              </Button>

              <div className="mt-10 p-6 rounded-2xl bg-muted/20 border border-border/50">
                <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-4">
                  {language === 'fr' ? 'Accès de Démonstration' : 'Demo Authorization'}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { email: 'admin@atlas.local', role: 'Administrator' },
                    { email: 'sales@atlas.local', role: 'Sales Team' }
                  ].map((acc) => (
                    <div key={acc.email} className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                      <span className="hover:text-foreground transition-colors cursor-pointer">{acc.email}</span>
                      <span className="px-2 py-0.5 bg-muted rounded uppercase text-[9px]">{acc.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="mt-12 text-center space-y-4">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em]">
            {language === 'fr'
              ? 'Sécurité bancaire • Chiffrement 256 bits • Loi Marocaine 2025'
              : 'Bank Grade Security • 256-bit Encryption • Moroccan Law 2025'}
          </p>
        </div>
      </div>
    </div>
  );
};
