export const availableSources = {
  banking: [
    {
      id: 'nbg',
      name: 'National Bank of Greece (NBG)',
      category: 'banking' as const,
      description: 'Banking Transactions',
      iconName: 'nbgLogo',
      connectionDetails: {
        navigate: 'BankSelection',
        title: 'Connect NBG to Your Data Wallet',
        subtitle: 'Securely import your NBG transaction data and earn money by sharing your anonymized financial activity.',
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
          // 'No account numbers or sensitive credentials',
        ],
        whatYouExport: [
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
      }

    }
  ]
}