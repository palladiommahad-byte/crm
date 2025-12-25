import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Globe } from 'lucide-react';

export const TopBar = () => {
  const { language, setLanguage, t } = useLanguage();

  const nextLabel = language === 'en' ? 'FR' : 'EN';
  const nextLang = language === 'en' ? 'fr' : 'en';

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold text-foreground">
          {t('welcome')}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setLanguage(nextLang)}
          className="flex items-center gap-2 rounded-full px-4 bg-background/60 hover:bg-muted"
        >
          <Globe className="h-4 w-4" />
          <span className="font-medium tracking-wide">{nextLabel}</span>
        </Button>
      </div>
    </header>
  );
};
