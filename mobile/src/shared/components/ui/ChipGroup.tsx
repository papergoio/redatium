import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { RemovableChip } from './RemovableChip';

export interface ChipData {
  id: string;
  label: string;
  customColor?: string;
}

interface ChipGroupProps {
  chips: ChipData[];
  onRemoveChip?: (chipId: string) => void;
  onPressChip?: (chipId: string) => void;
  selectedChips?: string[];
  scrollable?: boolean;
  showRemoveButton?: boolean;
  showLogo?: boolean;
  chipSize?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
}

export const ChipGroup: React.FC<ChipGroupProps> = ({
  chips,
  onRemoveChip,
  onPressChip,
  selectedChips = [],
  scrollable = false,
  showRemoveButton = false,
  showLogo = true,
  chipSize = 'medium',
  style,
  contentContainerStyle,
}) => {
  const renderChips = () => {
    return chips.map((chip) => (
      <RemovableChip
        key={chip.id}
        id={chip.id}
        label={chip.label}
        onRemove={
          showRemoveButton && onRemoveChip
            ? () => onRemoveChip(chip.id)
            : undefined
        }
        onPress={onPressChip ? () => onPressChip(chip.id) : undefined}
        showRemoveButton={showRemoveButton}
        selected={selectedChips.includes(chip.id)}
        showLogo={showLogo}
        customColor={chip.customColor}
        size={chipSize}
      />
    ));
  };

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={style}
        contentContainerStyle={[
          styles.scrollContent,
          contentContainerStyle,
        ]}
      >
        {renderChips()}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {renderChips()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  scrollContent: {
    flexDirection: 'row',
    paddingRight: 20,
  },
});
