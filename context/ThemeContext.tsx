import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useColorScheme, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AppTheme {
  isDark: boolean;
  primary: string;
  secondary: string;
  success: string;
  warning: string;
  danger: string;
  bg: string;
  surface: string;
  text: string;
  textMuted: string;
  textHint: string;
  border: string;
  dangerBg: string;
  dangerText: string;
  chipActiveBg: string;
  chipActiveText: string;
  modalOverlay: string;
  tagFavBg: string;
  tagFavText: string;
  tagBg: string;
  tagText: string;
  statusConcluidoBg: string;
  statusConcluidoText: string;
  statusAndamentoBg: string;
  statusAndamentoText: string;
  statusRascunhoBg: string;
  statusRascunhoText: string;
  tagClassBg: string;
  tagClassText: string;
  searchBg: string;
  blurTint: 'light' | 'dark';
}

export interface ThemeContextValue {
  theme: AppTheme;
  isDark: boolean;
  toggleTheme: () => Promise<void>;
  isBiometricEnabled: boolean;
  toggleBiometric: () => Promise<void>;
}

// 🎨 BYTEA DESIGN SYSTEM v1.0 - MODO CLARO
const lightTheme: AppTheme = {
  isDark: false,
  primary: '#3D7BFF',
  secondary: '#756BFF',
  success: '#32D583',
  warning: '#F79009',
  danger: '#F04438',
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#111827',
  textMuted: '#6B7280',
  textHint: '#9CA3AF',
  border: '#E2E8F0',
  dangerBg: '#FEF3F2',
  dangerText: '#F04438',
  chipActiveBg: '#3D7BFF',
  chipActiveText: '#FFFFFF',
  modalOverlay: 'rgba(17, 24, 39, 0.4)',
  tagFavBg: '#FEF0C7',
  tagFavText: '#F79009',
  tagBg: '#F1F5F9',
  tagText: '#6B7280',
  statusConcluidoBg: '#D1FADF',
  statusConcluidoText: '#12B76A',
  statusAndamentoBg: '#E0EAFF',
  statusAndamentoText: '#3D7BFF',
  statusRascunhoBg: '#F1F5F9',
  statusRascunhoText: '#6B7280',
  tagClassBg: '#EBE9FE',
  tagClassText: '#756BFF',
  searchBg: '#F1F5F9',
  blurTint: 'light',
};

// 🎨 BYTEA DESIGN SYSTEM v1.0 - MODO ESCURO
const darkTheme: AppTheme = {
  isDark: true,
  primary: '#3D7BFF',
  secondary: '#756BFF',
  success: '#32D583',
  warning: '#F79009',
  danger: '#F04438',
  bg: '#0D1117',
  surface: '#111827',
  text: '#F8FAFC',
  textMuted: '#9CA3AF',
  textHint: '#6B7280',
  border: '#1F2937',
  dangerBg: 'rgba(240, 68, 56, 0.15)',
  dangerText: '#FDA29B',
  chipActiveBg: '#3D7BFF',
  chipActiveText: '#FFFFFF',
  modalOverlay: 'rgba(0, 0, 0, 0.75)',
  tagFavBg: 'rgba(247, 144, 9, 0.15)',
  tagFavText: '#FEC84B',
  tagBg: '#1F2937',
  tagText: '#D1D5DB',
  statusConcluidoBg: 'rgba(50, 213, 131, 0.15)',
  statusConcluidoText: '#6CE9A6',
  statusAndamentoBg: 'rgba(61, 123, 255, 0.15)',
  statusAndamentoText: '#84ADFF',
  statusRascunhoBg: '#1F2937',
  statusRascunhoText: '#9CA3AF',
  tagClassBg: 'rgba(117, 107, 255, 0.15)',
  tagClassText: '#A49CFF',
  searchBg: '#1F2937',
  blurTint: 'dark',
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const systemColorScheme = useColorScheme();
  const [isDark, setIsDark] = useState(systemColorScheme === 'dark');
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadPreferences = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('@bytea_isDark');
        if (isMounted && savedTheme !== null) setIsDark(savedTheme === 'true');
        const savedBiometric = await AsyncStorage.getItem('@bytea_biometric');
        if (isMounted && savedBiometric !== null) setIsBiometricEnabled(savedBiometric === 'true');
      } catch (error) {
        console.error('Erro ao carregar preferências:', error);
      } finally {
        if (isMounted) setIsThemeLoaded(true);
      }
    };
    loadPreferences();
    return () => {
      isMounted = false;
    };
  }, []);

  const toggleTheme = async () => {
    const newValue = !isDark;
    setIsDark(newValue);
    try {
      await AsyncStorage.setItem('@bytea_isDark', String(newValue));
    } catch (error) {
      console.error('Erro ao salvar preferência de tema:', error);
    }
  };

  const toggleBiometric = async () => {
    const newValue = !isBiometricEnabled;
    setIsBiometricEnabled(newValue);
    try {
      await AsyncStorage.setItem('@bytea_biometric', String(newValue));
    } catch (error) {
      console.error('Erro ao salvar preferência de biometria:', error);
    }
  };

  const theme = isDark ? darkTheme : lightTheme;

  if (!isThemeLoaded) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: systemColorScheme === 'dark' ? '#0D1117' : '#F8FAFC',
        }}
      />
    );
  }

  return (
    <ThemeContext.Provider
      value={{ theme, isDark, toggleTheme, isBiometricEnabled, toggleBiometric }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve ser utilizado dentro de um ThemeProvider.');
  }
  return ctx;
};
