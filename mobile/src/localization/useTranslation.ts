import { useTranslation as useI18nextTranslation } from 'react-i18next';

export const useTranslation = () => {
  const { t, i18n } = useI18nextTranslation();

  const formatNumber = (num: number, options?: Intl.NumberFormatOptions): string => {
    return new Intl.NumberFormat(i18n.language, options).format(num);
  };

  const formatDate = (date: Date, options?: Intl.DateTimeFormatOptions): string => {
    return new Intl.DateTimeFormat(i18n.language, options).format(date);
  };

  const formatCurrency = (amount: number): string => {
    const currencySymbols: { [key: string]: string } = {
      en: '$',
      es: '€',
      fr: '€',
      de: '€',
      el: '€',
      zh: '¥',
      ar: 'ر.س',
      pt: 'R$',
      ru: '₽',
      ja: '¥',
      ko: '₩',
    };

    const symbol = currencySymbols[i18n.language.split('-')[0]] || '$';
    return `${symbol}${formatNumber(amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return {
    t,
    i18n,
    formatNumber,
    formatDate,
    formatCurrency,
  };
};
