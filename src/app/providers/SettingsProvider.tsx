import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { readLocal, writeLocal } from '../../services/storage/localStorageAdapter';
import { DEFAULT_CURRENCY } from '../../utils/format';
import type {
  AppSettings,
  CompanyProfile,
  CurrencySettings,
  GeneralPreferences,
} from '../../types';

const SETTINGS_KEY = 'settings';

export const DEFAULT_SETTINGS: AppSettings = {
  company: {
    companyName: '',
    legalForm: 'Auto-entrepreneur',
    ice: '',
    identifiantFiscal: '',
    rc: '',
    patente: '',
    address: '',
    city: 'Casablanca',
    phone: '',
    email: '',
    website: '',
  },
  preferences: {
    dateFormat: 'DD/MM/YYYY',
    numberFormat: 'fr-MA',
    compactSidebarDefault: false,
    showDemoBanner: true,
    localBackupReminder: true,
  },
  currency: DEFAULT_CURRENCY,
  language: 'fr',
};

interface SettingsContextValue {
  settings: AppSettings;
  updateCompany: (company: CompanyProfile) => void;
  updatePreferences: (preferences: GeneralPreferences) => void;
  updateCurrency: (currency: CurrencySettings) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function loadInitialSettings(): AppSettings {
  const stored = readLocal<Partial<AppSettings>>(SETTINGS_KEY, {});
  return {
    company: { ...DEFAULT_SETTINGS.company, ...(stored.company ?? {}) },
    preferences: { ...DEFAULT_SETTINGS.preferences, ...(stored.preferences ?? {}) },
    currency: { ...DEFAULT_SETTINGS.currency, ...(stored.currency ?? {}) },
    language: 'fr',
  };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());

  const persist = useCallback((next: AppSettings) => {
    setSettings(next);
    writeLocal(SETTINGS_KEY, next);
  }, []);

  const updateCompany = useCallback(
    (company: CompanyProfile) => {
      persist({ ...settings, company });
    },
    [persist, settings]
  );

  const updatePreferences = useCallback(
    (preferences: GeneralPreferences) => {
      persist({ ...settings, preferences });
    },
    [persist, settings]
  );

  const updateCurrency = useCallback(
    (currency: CurrencySettings) => {
      persist({ ...settings, currency });
    },
    [persist, settings]
  );

  const resetSettings = useCallback(() => {
    persist(DEFAULT_SETTINGS);
  }, [persist]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      updateCompany,
      updatePreferences,
      updateCurrency,
      resetSettings,
    }),
    [settings, updateCompany, updatePreferences, updateCurrency, resetSettings]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings doit être utilisé à l’intérieur d’un SettingsProvider.');
  }
  return ctx;
}
