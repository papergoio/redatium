import {useState, useCallback} from 'react';
import {ActionSheetOption} from './ActionSheet';

interface ActionSheetConfig {
  title?: string;
  message?: string;
  options: ActionSheetOption[];
  onOptionPress?: (option: ActionSheetOption) => void;
  cancelLabel?: string;
  showCancel?: boolean;
}

export const useActionSheet = () => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<ActionSheetConfig>({
    options: [],
  });

  const open = useCallback((newConfig: ActionSheetConfig) => {
    setConfig(newConfig);
    setVisible(true);
  }, []);

  const close = useCallback(() => {
    setVisible(false);
  }, []);

  return {
    visible,
    config,
    open,
    close,
  };
};
