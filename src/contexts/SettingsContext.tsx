/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';

interface BrandColors {
  primary: string;
  accent: string;
  background: string;
}

interface CompanySettings {
  name: string;
  ice: string;
  ifNumber: string;
  rcNumber: string;
  cnssNumber: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  vatRate: number;
  logo: string | null;
  brandColors: BrandColors;
}

interface SettingsContextType {
  settings: CompanySettings;
  updateSettings: (newSettings: Partial<CompanySettings>) => void;
  updateLogo: (logo: string | null) => void;
  updateBrandColors: (colors: Partial<BrandColors>) => void;
}

const defaultSettings: CompanySettings = {
  name: 'Ma Société SARL',
  ice: '001234567000089',
  ifNumber: '12345678',
  rcNumber: '98765',
  cnssNumber: '1234567890',
  address: '123 Boulevard Mohammed V',
  city: 'Casablanca',
  phone: '+212 522 123 456',
  email: 'contact@masociete.ma',
  vatRate: 20,
  logo: null,
  brandColors: {
    primary: '221 83% 53%', // Ocean Blue primary
    accent: '199 89% 48%', // Ocean Blue accent
    background: '210 40% 98%', // Ocean Blue background
  },
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<CompanySettings>(() => {
    try {
      const saved = localStorage.getItem('companySettings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...defaultSettings, ...parsed };
      }
    } catch (error) {
      console.error('Error loading settings from localStorage:', error);
    }
    return defaultSettings;
  });

  useEffect(() => {
    try {
      localStorage.setItem('companySettings', JSON.stringify(settings));

      // Apply brand colors to CSS variables
      const root = document.documentElement;
      root.style.setProperty('--primary', settings.brandColors.primary);
      root.style.setProperty('--accent', settings.brandColors.accent);
      root.style.setProperty('--background', settings.brandColors.background);
    } catch (error) {
      console.error('Error saving settings to localStorage:', error);
    }
  }, [settings]);

  const updateSettings = (newSettings: Partial<CompanySettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const updateLogo = (logo: string | null) => {
    setSettings(prev => ({ ...prev, logo }));
  };

  const updateBrandColors = (colors: Partial<BrandColors>) => {
    setSettings(prev => ({
      ...prev,
      brandColors: { ...prev.brandColors, ...colors },
    }));
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, updateLogo, updateBrandColors }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
