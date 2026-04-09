// Shared components barrel export

// Buttons
export {Button} from './components/buttons/Button';
export type {ButtonSize, ButtonVariant} from './components/buttons/Button';
// Legacy button exports for backward compatibility
export {PrimaryButton} from './components/buttons/PrimaryButton';
export {DestructiveButton} from './components/buttons/DestructiveButton';
export {GhostButton} from './components/buttons/GhostButton';

// UI Components
export { AppHeader } from './components/ui/AppHeader';
export { Chip } from './components/ui/Chip';
export { ChipGroup } from './components/ui/ChipGroup';
export { CompanyLogo } from './components/ui/CompanyLogo';
export { CurrencyAmount } from './components/ui/CurrencyAmount';
export { CustomText } from './components/ui/CustomText';
export { DataSourcePill } from './components/ui/DataSourcePill';
export { DataTypeSection } from './components/ui/DataTypeSection';
export { Divider } from './components/ui/Divider';
export { Icon } from './components/ui/Icon';
export { PixelPattern } from './components/ui/PixelPattern';
export { PriceSelector } from './components/ui/PriceSelector';
export { RedatiumLogo } from './components/ui/RedatiumLogo';
export { RemovableChip } from './components/ui/RemovableChip';
export { SectionHeader } from './components/ui/SectionHeader';
export { ToggleSwitch } from './components/ui/ToggleSwitch';
export { toastConfig } from './components/ui/ToastConfig';

// Modals
export { ActionSheet } from './components/modals/ActionSheet';
export type { ActionSheetOption } from './components/modals/ActionSheet';
export { useActionSheet } from './components/modals/useActionSheet';
export { TransferModal } from './components/modals/TransferModal';
export { default as ErrorModal } from './components/modals/ErrorModal';
export { default as ConfirmationModal } from './components/modals/ConfirmationModal';

// Hooks
export { useErrorModal } from './hooks';

// Navigation
export { BottomNavigation } from './components/navigation/BottomNavigation';
export { LiquidTabBar } from './components/navigation/LiquidTabBar';

// Cards
export { BankAccountCard } from './components/cards/BankAccountCard';
export type { BankAccountBalance } from './components/cards/BankAccountCard';
