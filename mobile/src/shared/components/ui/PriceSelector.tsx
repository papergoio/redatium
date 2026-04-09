import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';

interface PriceSelectorProps {
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  suggestedPrices?: number[];
  currency?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  style?: ViewStyle;
}

export const PriceSelector: React.FC<PriceSelectorProps> = ({
  label,
  value,
  onValueChange,
  suggestedPrices = [],
  currency = '¢',
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState(value.toString());

  useEffect(() => {
    setInputValue(value.toString());
  }, [value]);

  const handleInputChange = (text: string) => {
    // Allow only numbers
    const cleanedText = text.replace(/[^0-9]/g, '');
    setInputValue(cleanedText);

    const numValue = parseInt(cleanedText, 10);
    if (!isNaN(numValue) && numValue >= min && numValue <= max) {
      onValueChange(numValue);
    }
  };

  const handleInputEnd = () => {
    const numValue = parseInt(inputValue, 10);
    if (isNaN(numValue) || numValue < min) {
      setInputValue(min.toString());
      onValueChange(min);
    } else if (numValue > max) {
      setInputValue(max.toString());
      onValueChange(max);
    }
  };

  const handleSuggestionPress = (price: number) => {
    if (!disabled) {
      onValueChange(price);
      setInputValue(price.toString());
    }
  };

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>

      <View style={styles.inputContainer}>
        <TextInput
          style={[
            styles.input,
            {
              color: theme.colors.primary,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
          value={inputValue}
          onChangeText={handleInputChange}
          onEndEditing={handleInputEnd}
          keyboardType="numeric"
          editable={!disabled}
          maxLength={3}
        />
        <Text style={[styles.currency, { color: theme.colors.primary }]}>
          {currency}
        </Text>
      </View>

      {suggestedPrices.length > 0 && (
        <View style={styles.suggestionsContainer}>
          <Text
            style={[
              styles.suggestionsLabel,
              { color: theme.colors.textTertiary },
            ]}
          >
            {t('dataTypes.suggestedPrice')}:
          </Text>
          <View style={styles.suggestionButtons}>
            {suggestedPrices.map((price) => (
              <TouchableOpacity
                key={price}
                style={[
                  styles.suggestionButton,
                  {
                    backgroundColor:
                      value === price
                        ? theme.colors.primary
                        : theme.colors.surfaceVariant,
                  },
                ]}
                onPress={() => handleSuggestionPress(price)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <Text
                  style={[
                    styles.suggestionText,
                    {
                      color:
                        value === price
                          ? theme.colors.textInverse
                          : theme.colors.text,
                    },
                  ]}
                >
                  {price}{currency}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  label: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 12,
    textAlign: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 24,
  },
  input: {
    fontSize: 72,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    minWidth: 120,
    textAlign: 'right',
  },
  currency: {
    fontSize: 48,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    marginLeft: 4,
  },
  suggestionsContainer: {
    alignItems: 'center',
  },
  suggestionsLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 12,
  },
  suggestionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  suggestionButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
    minWidth: 80,
    alignItems: 'center',
  },
  suggestionText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
