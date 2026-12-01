'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { StoreId } from '@/lib/stores';

export type Language = 'en' | 'es';
export type Currency = 'USD' | 'CRC';
export type Theme = 'dark' | 'light';

interface AppContextType {
  language: Language;
  currency: Currency;
  theme: Theme;
  exchangeRate: number;
  defaultStore: StoreId;
  compareAllStores: boolean;
  priceDropAlerts: boolean;
  locationName: string;
  setLanguage: (lang: Language) => void;
  setCurrency: (currency: Currency) => void;
  setTheme: (theme: Theme) => void;
  setDefaultStore: (store: StoreId) => void;
  setCompareAllStores: (val: boolean) => void;
  setPriceDropAlerts: (val: boolean) => void;
  setLocationName: (loc: string) => void;
  toggleTheme: () => void;
  translate: (text: string) => Promise<string>;
  groceryListCount: number;
  setGroceryListCount: (count: number) => void;
  formatPrice: (priceInCrc: number) => string;
  formatCompactPrice: (priceInCrc: number) => string;
  t: (en: string, es: string) => string;
}

const AppContext = createContext<AppContextType>({
  language: 'en',
  currency: 'CRC',
  theme: 'light',
  exchangeRate: 515,
  defaultStore: 'maxipali',
  compareAllStores: true,
  priceDropAlerts: true,
  locationName: 'San José, Costa Rica',
  setLanguage: () => {},
  setCurrency: () => {},
  setTheme: () => {},
  setDefaultStore: () => {},
  setCompareAllStores: () => {},
  setPriceDropAlerts: () => {},
  setLocationName: () => {},
  toggleTheme: () => {},
  translate: async (text) => text,
  groceryListCount: 0,
  setGroceryListCount: () => {},
  formatPrice: () => '',
  formatCompactPrice: () => '',
  t: (en) => en,
});

export const useAppContext = () => useContext(AppContext);

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider = ({ children }: AppProviderProps) => {
  const [language, setLanguageState] = useState<Language>('en');
  const [currency, setCurrencyState] = useState<Currency>('CRC');
  const [theme, setThemeState] = useState<Theme>('light');
  const [exchangeRate, setExchangeRate] = useState(515);
  const [groceryListCount, setGroceryListCount] = useState(0);
  const [defaultStore, setDefaultStoreState] = useState<StoreId>('maxipali');
  const [compareAllStores, setCompareAllStoresState] = useState(true);
  const [priceDropAlerts, setPriceDropAlertsState] = useState(true);
  const [locationName, setLocationNameState] = useState('San José, Costa Rica');

  useEffect(() => {
    const savedLanguage = localStorage.getItem('language') as Language | null;
    const savedCurrency = localStorage.getItem('currency') as Currency | null;
    const savedStore = localStorage.getItem('defaultStore') as StoreId | null;
    const savedCompareAll = localStorage.getItem('compareAllStores');
    const savedPriceAlerts = localStorage.getItem('priceDropAlerts');
    const savedLocation = localStorage.getItem('locationName');

    if (savedLanguage === 'en' || savedLanguage === 'es') setLanguageState(savedLanguage);
    if (savedCurrency === 'CRC' || savedCurrency === 'USD') setCurrencyState(savedCurrency);
    if (savedStore) setDefaultStoreState(savedStore);
    if (savedCompareAll !== null) setCompareAllStoresState(savedCompareAll === 'true');
    if (savedPriceAlerts !== null) setPriceDropAlertsState(savedPriceAlerts === 'true');
    if (savedLocation) setLocationNameState(savedLocation);

    document.documentElement.classList.remove('dark');
    document.documentElement.setAttribute('data-theme', 'light');

    const fetchExchangeRate = async () => {
      try {
        const response = await fetch('https://v6.exchangerate-api.com/v6/1df26945f747275d9fb40bdc/latest/USD');
        const data = await response.json();
        if (data?.conversion_rates?.CRC) {
          setExchangeRate(data.conversion_rates.CRC);
        }
      } catch {
        setExchangeRate(515);
      }
    };

    fetchExchangeRate();
    const interval = setInterval(fetchExchangeRate, 3600000);
    return () => clearInterval(interval);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  }, []);

  const setCurrency = useCallback((curr: Currency) => {
    setCurrencyState(curr);
    localStorage.setItem('currency', curr);
  }, []);

  const setTheme = useCallback((nextTheme: Theme) => {
    setThemeState(nextTheme);
    localStorage.setItem('theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const setDefaultStore = useCallback((store: StoreId) => {
    setDefaultStoreState(store);
    localStorage.setItem('defaultStore', store);
  }, []);

  const setCompareAllStores = useCallback((val: boolean) => {
    setCompareAllStoresState(val);
    localStorage.setItem('compareAllStores', String(val));
  }, []);

  const setPriceDropAlerts = useCallback((val: boolean) => {
    setPriceDropAlertsState(val);
    localStorage.setItem('priceDropAlerts', String(val));
  }, []);

  const setLocationName = useCallback((loc: string) => {
    setLocationNameState(loc);
    localStorage.setItem('locationName', loc);
  }, []);

  const translate = useCallback(
    async (text: string): Promise<string> => {
      if (!text) return '';
      try {
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            from: language === 'en' ? 'es' : 'en',
            to: language,
          }),
        });
        if (!response.ok) return text;
        const data = await response.json();
        return data.translatedText || text;
      } catch {
        return text;
      }
    },
    [language]
  );

  const formatPrice = useCallback(
    (priceInCrc: number): string => {
      const safe = Number.isFinite(priceInCrc) ? priceInCrc : 0;
      if (currency === 'USD') {
        const usdPrice = safe / (exchangeRate || 515);
        return `$${usdPrice.toFixed(2)}`;
      }
      return `₡${Math.round(safe).toLocaleString('en-US')}`;
    },
    [currency, exchangeRate]
  );

  const formatCompactPrice = useCallback(
    (priceInCrc: number): string => {
      const safe = Number.isFinite(priceInCrc) ? priceInCrc : 0;
      if (currency === 'USD') {
        const usd = safe / (exchangeRate || 515);
        return usd >= 1000 ? `$${(usd / 1000).toFixed(1)}K` : `$${usd.toFixed(0)}`;
      }
      if (safe >= 1000) {
        return `₡${(safe / 1000).toFixed(safe >= 10000 ? 0 : 1)}K`;
      }
      return `₡${Math.round(safe).toLocaleString('en-US')}`;
    },
    [currency, exchangeRate]
  );

  const t = useCallback((en: string, es: string) => (language === 'es' ? es : en), [language]);

  return (
    <AppContext.Provider
      value={{
        language,
        currency,
        theme,
        exchangeRate,
        defaultStore,
        compareAllStores,
        priceDropAlerts,
        locationName,
        setLanguage,
        setCurrency,
        setTheme,
        setDefaultStore,
        setCompareAllStores,
        setPriceDropAlerts,
        setLocationName,
        toggleTheme,
        translate,
        groceryListCount,
        setGroceryListCount,
        formatPrice,
        formatCompactPrice,
        t,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
