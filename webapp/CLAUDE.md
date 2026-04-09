# CLAUDE.md - Redatium Web App

This file provides guidance to Claude Code when working with the Redatium web application.

## Project Overview

The Redatium Web App is the web portal for **Data Consumers** and **Platform Operators** to interact with the SOLIDUS data marketplace platform.

## Tech Stack

- **Framework**: React 18
- **Build Tool**: Vite 5
- **Language**: JavaScript (plain JS - hackathon approach)
- **Routing**: React Router DOM
- **HTTP Client**: Native Fetch API (no axios)
- **State Management**: React hooks and Context API (no Redux/Zustand)
- **Styling**: Plain CSS files co-located with components
- **Internationalization**: i18next with React hooks (fully integrated)
- **Theme**: Light/Dark mode with Context API and CSS variables (fully implemented)
- **Authentication**: MetaMask wallet integration with SDK

## How to Run

```bash
# Install dependencies
npm install

# Start development server
npm run dev
# App runs on http://localhost:5173

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
webapp/
├── src/
│   ├── components/
│   │   ├── ui/              # Reusable UI elements (TopBar, StatusBadge, Pager, modals, etc.)
│   │   ├── pages/           # Page-level components (Dashboard, BrowseUsers, Requests, etc.)
│   │   └── Layout.jsx       # Main layout with sidebar navigation
│   ├── services/            # API service classes (singleton pattern)
│   │   ├── BaseService.js   # Base class with fetch wrapper
│   │   ├── DatasetService.js # Dataset-related API calls
│   │   ├── ChannelService.js # State channel operations
│   │   ├── BlockchainService.js # On-chain interactions
│   │   ├── channel/         # State channel protocol (adapter, manager, store)
│   │   ├── disputes/        # Dispute resolution handler
│   │   ├── signing/         # Transaction signing (ethers6, local)
│   │   └── transport/       # WebRTC + SignalR transport layer
│   ├── contexts/            # React contexts (Auth, Theme, Channel, Toast)
│   ├── hooks/               # Custom React hooks
│   ├── utils/               # Utility functions
│   ├── config/
│   │   └── env.js           # Environment configuration
│   ├── App.jsx              # Main app with routing
│   └── main.jsx             # Entry point
├── .env.example             # Environment variable template
└── vite.config.js           # Vite configuration
```

## Architecture Patterns

### Service Classes (Singleton Pattern)

Each service:
1. Extends `BaseService` for common HTTP methods
2. **Stores fetched data as class properties**
3. Exposes methods for API operations
4. Is exported as a **single instance**

**Example:**
```javascript
class DatasetService extends BaseService {
  constructor() {
    super();
    this.datasets = null;  // Store fetched data as class property
  }

  async getAllDatasets() {
    const response = await this.get('/dataset/list');
    this.datasets = response;
    return response;
  }
}

export default new DatasetService(); // Export singleton
```

### Component Organization

- **UI Components** (`components/ui/`): Pure, reusable elements
- **Page Components** (`components/pages/`): Full-page views
- **Layout Components**: Top-level wrappers

### Context Providers

The app uses React Context API for global state management:

#### **ThemeContext** (`contexts/ThemeContext.jsx`)
- Manages light/dark theme state
- Provides: `theme`, `setTheme`, `toggleTheme`
- Persists theme preference to localStorage
- Updates `data-theme` attribute on root element

#### **AuthContext** (`contexts/AuthContext.jsx`)
- Manages MetaMask wallet authentication
- Provides: `isConnected`, `account`, `connect`, `disconnect`
- Integrates with `@metamask/sdk-react`
- Persists wallet address to localStorage
- Handles connection states and errors

## Implemented Pages (`components/pages/`)

### **WalletConnect** (`WalletConnect.jsx`)
- Landing page for unauthenticated users
- MetaMask wallet connection interface
- Split layout: preview image (left) + login form (right)
- Connection states: idle → loading → success
- Redirects to Dashboard after successful authentication

### **Dashboard** (`Dashboard.jsx`)
- Main landing page after authentication
- Displays dataset cards with icons (Financial, Health, Other data types)
- Recent Activity table showing transactions with status badges
- TopBar with search and "Request Data" button
- Real-time data from DatasetService and DataTransactionService

### **Browse Users** (`BrowseUsers.jsx`)
- Browse and filter available datasets
- Multi-filter support: Type, Period, Ratings
- Searchable data table with pagination
- Row selection for bulk actions
- "Request Data" button for selected datasets
- Real-time data from DatasetService with 20 items per page

### **Requests** (`Requests.jsx`)
- Displays user's incoming and outgoing data sharing requests
- Request management with status tracking

## Reusable UI Components (`components/ui/`)

### Available Components

#### **TopBar**
- Shared header component across Dashboard and Browse Users pages
- Contains: Search input, notification bell icon, user ID display
- Props: `onSearch`, `userID`, `showRequestDataButton`

#### **FilterDropdown**
- Reusable dropdown for filtering
- Props: `options`, `value`, `onChange`, `placeholder`
- Used for: All Type, Period, Ratings filters

#### **RatingStars**
- Display star ratings (1-5 stars) with green pill background
- Props: `rating` (number 1-5)
- Visual: Filled stars in green pill container

#### **StatusBadge**
- Status indicator with colored background
- Props: `status` (string), `variant` (success/pending/error)
- Used in: Recent Activity table, transaction status

#### **ThemeToggle**
- Toggle between light and dark modes
- Uses Context API for theme state
- Integrated in sidebar footer

#### **Pager**
- Pagination component for data tables
- Props: `currentPage`, `totalPages`, `onPageChange`, `totalRecords`
- Used in Browse Users page

### Styling Conventions

- Each component has its own `.css` file
- Class-based naming (no CSS modules)
- Full light/dark mode support via CSS variables
- All colors, spacing, typography, and shadows defined as CSS variables in `index.css`

## Design System (`index.css`)

The app uses a comprehensive design system with CSS variables organized by theme:

### **Shared Variables**
- Typography: Font families (Satoshi), weights, sizes, line heights
- Spacing: `--spacing-xs` to `--spacing-16xl`
- Border Radius: `--radius-sm` to `--radius-full`

### **Theme-Specific Variables** (`data-theme="light"` or `data-theme="dark"`)

#### Colors
- Primary: `--primary-color`, `--primary-hover`, `--primary-light`
- Secondary: `--secondary-color`, `--secondary-background`
- Grayscale: `--gray-50` through `--gray-700`
- Semantic: `--color-success`, `--color-error`, `--color-pending`

#### Backgrounds
- `--bg-main`, `--bg-card`, `--bg-input`, `--bg-sidebar`
- Gradients: `--gradient-primary`, `--gradient-secondary`

#### Text Colors
- `--text-primary`, `--text-secondary`, `--text-tertiary`
- `--text-on-primary`, `--text-disabled`

#### Borders & Shadows
- Border colors with hover and focus states
- Shadow system from `--shadow-xs` to `--shadow-2xl`
- Specialized shadows for cards and primary buttons

## Backend API

- **Base URL**: Configured via `VITE_API_BASE_URL` in `.env`
- **Request Format**:
```javascript
{
  header: { userId: "guid" },
  payload: { /* data */ }
}
```
- **Response Format**:
```javascript
{
  payload: { /* data */ },
  exception: { code: "string", description: "string" }
}
```

## Implemented Features

### Light/Dark Mode ✅
- **ThemeContext** (`contexts/ThemeContext.jsx`): Manages theme state with Context API
- **CSS Variables**: Comprehensive design system in `index.css` with theme-specific variables
- **ThemeToggle Component**: Sun/Moon icon toggle in sidebar footer
- **Automatic Persistence**: Theme preference saved to localStorage
- Supports both `light` and `dark` themes with smooth transitions

### Internationalization (i18n) ✅
- **i18next**: Fully integrated with React hooks (`useTranslation`)
- **Translation Files**: Located in `src/locales/en/` and `src/locales/el/`
- **Language Support**: English (en) and Greek (el)
- **Language Persistence**: Selected language saved to localStorage
- Used throughout all components with `t()` function

### Authentication ✅
- **MetaMask Integration**: Using `@metamask/sdk-react`
- **AuthContext** (`contexts/AuthContext.jsx`): Manages wallet connection state
- **Wallet Connect Flow**: Loading → Success → Dashboard
- **Protected Routes**: Automatic redirect to `/connect` if not authenticated
- **Session Persistence**: Wallet address stored in localStorage

## Current Status

### Completed
- React 18 + Vite 5 setup
- Project structure and architecture
- Layout with gradient sidebar navigation
- Light/Dark theme with ThemeContext and CSS variables
- i18next internationalization (English + Greek)
- MetaMask wallet authentication flow (SIWE)
- Dashboard page with datasets and recent activity
- Browse Users page with filtering, search, and pagination
- Requests page with data sharing request management
- State channel protocol for off-chain data exchange
- Dispute resolution via on-chain adjudicator
- Complete design system with CSS variables
- Service layer with singleton pattern
- Reusable UI components (TopBar, FilterDropdown, RatingStars, StatusBadge, Pager, ThemeToggle)
- Real API integration with backend
