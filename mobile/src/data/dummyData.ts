// Dummy data for Redatium app

export const dummyUser = {
  name: 'Konstantinos',
  walletAddress: 'AB4X-72KP-LQ9M-Q6FD',
  balance: 38,
  currency: '¢',
  isAuthenticated: true,
};

export const dummyDataTypes = {
  banking: {
    requestCount: 2,
    sharingCount: 2,
    earnings: 10,
    sources: [
      { id: 'eurobank', label: 'Eurobank' },
      { id: 'revolut', label: 'Revolut' },
      { id: 'n26', label: 'N26' },
    ],
    sharedWith: [
      { id: 'spendlytics', label: 'Spendlytics' },
      { id: 'finscope', label: 'Finscope' },
    ],
  },
  location: {
    requestCount: 2,
    sharingCount: 1,
    earnings: 5,
    sources: [
      { id: 'google', label: 'Google' },
    ],
    sharedWith: [
      { id: 'openharbor', label: 'OpenHarbor' },
    ],
  },
  browsing: {
    requestCount: 2,
    sharingCount: 2,
    earnings: 5,
    sources: [],
    sharedWith: [
      { id: 'urbanflow', label: 'UrbanFlow' },
      { id: 'spendlytics', label: 'Spendlytics' },
    ],
  },
  health: {
    requestCount: 0,
    sharingCount: 0,
    earnings: 0,
    sources: [],
    sharedWith: [],
  },
};

export const dummyRequests = {
  new: [
    {
      id: '1',
      companyId: 'spendlytics',
      companyName: 'Spendlytics',
      dataType: 'Loan Payments',
      price: 6,
      status: 'pending' as const,
      expiresIn: 600,
    },
    {
      id: '2',
      companyId: 'urbanflow',
      companyName: 'UrbanFlow',
      dataType: 'Browsing History',
      price: 6,
      status: 'pending' as const,
      expiresIn: 600,
    },
  ],
  accepted: [
    {
      id: '3',
      companyId: 'finscope',
      companyName: 'Finscope',
      dataType: 'Card Transactions',
      price: 5,
      status: 'accepted' as const,
      message: 'Finscope has confirmed and is ready to receive your data!',
      expiresIn: 540,
    },
  ],
  declined: [],
};

export const dummyEarnings = [
  {
    id: '1',
    title: 'Browsing History',
    amount: 5,
    company: 'Spendlytics',
    date: 'Today, 2:30 PM',
  },
  {
    id: '2',
    title: 'Location History',
    amount: 5,
    company: 'Google',
    date: 'Yesterday, 11:45 AM',
  },
  {
    id: '3',
    title: 'Recent Transactions',
    amount: 5,
    company: 'Eurobank',
    date: 'April 22, 10:43 AM',
  },
];

export const dummyBankingSources = [
  { id: 'eurobank', name: 'Eurobank', connected: true },
  { id: 'revolut', name: 'Revolut', connected: true },
  { id: 'n26', name: 'N26', connected: true },
  { id: 'piraeus', name: 'Piraeus Bank', connected: false },
  { id: 'nbg', name: 'NBG', connected: false },
];

export const dummyLanguages = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά' },
];

export const dummyThemes = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
  { id: 'auto', name: 'Auto (System)' },
];

// Data Wallet Details
export const dataWalletDetails = {
  banking: {
    totalEarnings: 10,
    categories: [
      {
        id: 'card-transactions',
        title: 'Card Transactions',
        offerPrice: 5,
        dataFrom: [
          { id: 'eurobank', name: 'Eurobank' },
          { id: 'revolut', name: 'Revolut' },
          { id: 'n26', name: 'N26' },
        ],
        sharedWith: [
          { id: 'spendlytics', name: 'Spendlytics' },
          { id: 'finscope', name: 'Finscope' },
          { id: 'urbanflow', name: 'UrbanFlow' },
        ],
        lastSync: 'April 22, 10:43 AM',
      },
      {
        id: 'loan-payments',
        title: 'Loan Payments',
        offerPrice: 5,
        dataFrom: [
          { id: 'eurobank', name: 'Eurobank' },
          { id: 'revolut', name: 'Revolut' },
          { id: 'n26', name: 'N26' },
        ],
        sharedWith: [
          { id: 'spendlytics', name: 'Spendlytics' },
          { id: 'finscope', name: 'Finscope' },
          { id: 'datalytics', name: 'Datalytics' },
        ],
        lastSync: 'April 22, 10:43 AM',
      },
    ],
    pendingRequests: [
      // {
      //   id: '1',
      //   companyName: 'Spendlytics',
      //   requestType: 'Loan Payments',
      //   buttonText: 'Manage Request',
      // },
      // {
      //   id: '2',
      //   companyName: 'Urban Flow',
      //   requestType: 'Loan Payments',
      //   buttonText: 'Manage Request',
      // },
    ],
  },
  location: {
    totalEarnings: 5,
    categories: [
      {
        id: 'location-history',
        title: 'Location History',
        offerPrice: 5,
        dataFrom: [
          { id: 'google', name: 'Google' },
        ],
        sharedWith: [
          { id: 'urbanflow', name: 'UrbanFlow' },
        ],
        lastSync: 'April 22, 10:43 AM',
      },
    ],
    pendingRequests: [],
  },
  browsing: {
    totalEarnings: 5,
    categories: [
      {
        id: 'browsing-history',
        title: 'Browsing History',
        offerPrice: 5,
        dataFrom: [
          { id: 'chrome', name: 'Chrome' },
          { id: 'firefox', name: 'Firefox' },
        ],
        sharedWith: [
          { id: 'spendlytics', name: 'Spendlytics' },
          { id: 'urbanflow', name: 'UrbanFlow' },
        ],
        lastSync: 'April 22, 10:43 AM',
      },
    ],
    pendingRequests: [],
  },
  health: {
    totalEarnings: 0,
    categories: [],
    pendingRequests: [],
  },
};

// Available data sources for connection
export const availableDataSources = [
  {
    id: 'nbg',
    name: 'NBG',
    category: 'banking' as const,
    description: 'Banking Transactions',
    icon: 'nbg',
  }

];

// Connection details for each data source
// @ts-ignore
// @ts-ignore
export const connectionDetails: Record<string, {
  title: string;
  subtitle: string;
  benefits: Array<{ title: string; description: string }>;
  whatYouImport: string[];
  whatYouExport: string[];
  dataTypes: Array<{
    id: string;
    name: string;
    enabled: boolean;
    suggestedPrices: number[];
  }>;
}> = {
  n26: {
    title: 'Connect N26 to Your Data Wallet',
    subtitle: 'Securely import your N26 transaction data and earn money by sharing your anonymized financial activity.',
    benefits: [
      {
        title: 'Monetize your financial data on your terms',
        description: '',
      },
      {
        title: 'Contribute to ethical financial research',
        description: '',
      },
    ],
    whatYouImport: [
      'Transaction history (amounts, categories)',
      'Spending patterns (e.g. groceries, transport, entertainment)',
      'Monthly totals and averages',
      'No account numbers or sensitive credentials',
    ],
    whatYouExport: [
      'All data is encrypted and stored securely',
      'All data is encrypted and stored securely',
    ],
    dataTypes: [
      {
        id: 'loan-payments',
        name: 'Loan Payments',
        enabled: false,
        suggestedPrices: [2, 4, 8],
      },
      {
        id: 'card-transactions',
        name: 'Card Transactions',
        enabled: true,
        suggestedPrices: [2, 4, 8],
      },
    ],
  },
  eurobank: {
    title: 'Connect Eurobank to Your Data Wallet',
    subtitle: 'Securely import your Eurobank transaction data and earn money by sharing your anonymized financial activity.',
    benefits: [
      {
        title: 'Monetize your financial data on your terms',
        description: '',
      },
      {
        title: 'Contribute to ethical financial research',
        description: '',
      },
    ],
    whatYouImport: [
      'Transaction history (amounts, categories)',
      'No account numbers or sensitive credentials',
    ],
    whatYouExport: [
      'All data is encrypted and stored securely',
      'All data is encrypted and stored securely',
    ],
    dataTypes: [
      {
        id: 'loan-payments',
        name: 'Loan Payments',
        enabled: true,
        suggestedPrices: [2, 4, 8],
      },
      {
        id: 'card-transactions',
        name: 'Card Transactions',
        enabled: true,
        suggestedPrices: [2, 4, 8],
      },
    ],
  },
  revolut: {
    title: 'Connect Revolut to Your Data Wallet',
    subtitle: 'Securely import your Revolut transaction data and earn money by sharing your anonymized financial activity.',
    benefits: [
      {
        title: 'Monetize your financial data on your terms',
        description: '',
      },
      {
        title: 'Contribute to ethical financial research',
        description: '',
      },
    ],
    whatYouImport: [
      'Transaction history (amounts, categories)',
      'Spending patterns (e.g. groceries, transport, entertainment)',
      'Monthly totals and averages',
      'No account numbers or sensitive credentials',
    ],
    whatYouExport: [
      'All data is encrypted and stored securely',
      'All data is encrypted and stored securely',
    ],
    dataTypes: [
      {
        id: 'card-transactions',
        name: 'Card Transactions',
        enabled: true,
        suggestedPrices: [2, 4, 8],
      },
    ],
  },
    nbg: {
    navigate: 'BankSelection',
    title: 'Connect Nbg to Your Data Wallet',
    subtitle: 'Securely import your Nbg transaction data and earn money by sharing your anonymized financial activity.',
    benefits: [
      {
        title: 'Monetize your financial data on your terms',
        description: '',
      },
      {
        title: 'Contribute to ethical financial research',
        description: '',
      },
    ],
    whatYouImport: [
      'Transaction history (amounts, categories)',
      'Spending patterns (e.g. groceries, transport, entertainment)',
      'Monthly totals and averages',
      'No account numbers or sensitive credentials',
    ],
    whatYouExport: [
      'All data is encrypted and stored securely',
      'All data is encrypted and stored securely',
    ],
    dataTypes: [
      {
        id: 'card-transactions',
        name: 'Card Transactions',
        enabled: true,
        suggestedPrices: [2, 4, 8],
      },
    ],
  },
};
