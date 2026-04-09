import React, { createContext, useContext, ReactNode } from 'react';
import useMetaMask, { UseMetaMaskReturn } from './useMetaMask';
import { WalletConnectConfig } from './WalletConnectService';

interface WalletContextType extends UseMetaMaskReturn {}

const WalletContext = createContext<WalletContextType | null>(null);

interface WalletProviderProps {
  children: ReactNode;
  config?: Partial<WalletConnectConfig>;
}

export const WalletProvider: React.FC<WalletProviderProps> = ({ children, config }) => {
  const defaultConfig: WalletConnectConfig = {
    projectId: config?.projectId || 'YOUR_PROJECT_ID',
    alchemyApiKey: config?.alchemyApiKey || 'YOUR_ALCHEMY_API_KEY',
    dappMetadata: {
      name: config?.dappMetadata?.name || 'Redatium',
      url: config?.dappMetadata?.url || 'https://redatium.app',
      iconUrl: config?.dappMetadata?.iconUrl || 'https://redatium.app/icon.png',
    },
  };

  const wallet = useMetaMask(defaultConfig);

  return (
    <WalletContext.Provider value={wallet}>
      {children}
    </WalletContext.Provider>
  );
};

export const useWalletContext = (): WalletContextType => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWalletContext must be used within a WalletProvider');
  }
  return context;
};

export default WalletProvider;
