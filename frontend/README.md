# MedLink Frontend - Healthcare Dashboard System

A modern, secure React frontend for the MedLink blockchain-based healthcare data sharing and organ donation platform.

## 🚀 Features

### 🔐 Wallet Integration
- **MetaMask Connection**: Seamless Web3 wallet integration
- **Multi-Network Support**: Ganache (development) and Sepolia (testnet)
- **Auto-Reconnect**: Persistent wallet sessions
- **Transaction Management**: Real-time transaction status tracking

### 👥 Role-Based Dashboards

#### 🏥 Patient Dashboard
- **Donor Pledge Management**: Register as organ donor with medical history
- **Organ Requests**: Submit and track organ transplant requests  
- **EHR Management**: Upload and manage electronic health records
- **Consent Control**: Grant/revoke doctor access to medical data
- **ZK Proof Generation**: Privacy-preserving medical proofs

#### 👨‍⚕️ Doctor Dashboard  
- **Patient Search**: Find patients with consent-based access
- **EHR Viewer**: Secure access to patient medical records
- **Donor Management**: View and verify donor registrations
- **Organ Matching**: AI-powered donor-recipient matching tools
- **ZK Proof Verification**: Verify patient medical proofs

#### 🔧 Admin Dashboard
- **System Oversight**: Monitor platform health and usage
- **Donor Verification**: Approve/reject donor applications
- **Organ Allocation**: Manage organ allocation processes
- **User Management**: Role assignment and user verification
- **Analytics**: Real-time system statistics and insights

### 🌐 Public Features
- **Landing Page**: Platform introduction and features
- **Public Statistics**: Anonymized platform metrics
- **About Page**: Mission, technology, and team information

## 🛠️ Technology Stack

### Core Framework
- **React 18** - Modern React with hooks and concurrent features
- **TypeScript** - Full type safety and developer experience
- **Vite** - Lightning-fast build tool and dev server

### UI/UX
- **Tailwind CSS** - Utility-first CSS framework
- **ShadCN/UI** - High-quality, accessible component library
- **Lucide React** - Beautiful, consistent icon library
- **Framer Motion** - Smooth animations and transitions
- **Recharts** - Responsive charts and data visualization

### State Management & Data
- **Zustand** - Lightweight, scalable state management
- **React Query** - Server state management and caching
- **React Hook Form** - Performant forms with easy validation
- **Zod** - Runtime type validation and form schemas

### Blockchain Integration
- **Ethers.js v6** - Ethereum library for Web3 interactions
- **MetaMask Integration** - Wallet connection and transaction signing
- **Smart Contract ABIs** - Type-safe contract interactions

### Routing & Navigation
- **React Router v6** - Declarative routing with nested routes
- **Protected Routes** - Role-based access control
- **Layout System** - Consistent navigation and structure

## 📁 Project Structure

```
src/
├── components/           # Reusable UI components
│   ├── ui/              # ShadCN/UI base components
│   ├── layout/          # Layout components (headers, sidebars)
│   └── shared/          # Shared business components
├── pages/               # Page components
│   ├── dashboard/       # Role-based dashboard pages
│   ├── auth/           # Authentication pages
│   └── public/         # Public pages
├── hooks/               # Custom React hooks
│   ├── useWallet.ts    # Wallet connection and management
│   ├── useContract.ts  # Smart contract interactions
│   ├── useAuth.ts      # Authentication state
│   └── useAPI.ts       # API calls with React Query
├── store/               # Zustand state stores
│   ├── authStore.ts    # Authentication state
│   ├── walletStore.ts  # Wallet connection state
│   └── notificationStore.ts # Toast notifications
├── services/            # External service integrations
│   ├── api.ts          # Backend API client
│   ├── blockchain.ts   # Blockchain service utilities
│   └── ipfs.ts         # IPFS file storage
├── types/               # TypeScript type definitions
│   └── index.ts        # Global type definitions
├── utils/               # Utility functions
│   ├── index.ts        # Common utilities
│   └── constants.ts    # App constants and configuration
└── contracts/           # Smart contract ABIs and addresses
    ├── abis/           # Contract ABI JSON files
    └── addresses.ts    # Contract deployment addresses
```

## 🎨 Design System

### Color Palette
- **Primary Blue**: `#3B82F6` - Trust and healthcare
- **Success Green**: `#10B981` - Verified status and success
- **Warning Yellow**: `#F59E0B` - Pending status and caution  
- **Danger Red**: `#EF4444` - Errors and rejected status

### Typography
- **Font Family**: Inter (clean, professional)
- **Heading Scale**: Tailwind's default scale (text-xs to text-6xl)
- **Font Weights**: 300 (light), 400 (normal), 500 (medium), 600 (semibold), 700 (bold)

### Status Indicators
- **Pending**: Yellow background with amber text
- **Verified**: Green background with emerald text  
- **Active**: Blue background with sky text
- **Rejected**: Red background with rose text

## 🔧 Setup Instructions

### Prerequisites
- **Node.js**: v18 or higher
- **npm**: v8 or higher
- **MetaMask**: Browser extension installed

### Installation

1. **Clone and navigate to frontend directory**:
   ```bash
   cd frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Environment setup**:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start development server**:
   ```bash
   npm run dev
   ```

5. **Open browser**: Navigate to `http://localhost:3000`

### Environment Variables

Create a `.env` file based on `.env.example`:

```bash
# API Configuration
VITE_API_BASE_URL=http://localhost:3001/api
VITE_WS_URL=ws://localhost:3001

# Blockchain Configuration  
VITE_BLOCKCHAIN_NETWORK=ganache
VITE_GANACHE_URL=http://127.0.0.1:8545

# Smart Contract Addresses
VITE_ACCESS_CONTROL_ADDRESS=0xYourContractAddress
VITE_DONOR_REGISTRY_ADDRESS=0xYourContractAddress
VITE_EHR_REGISTRY_ADDRESS=0xYourContractAddress
VITE_ORGAN_ALLOCATION_ADDRESS=0xYourContractAddress
```

## 📜 Available Scripts

- **`npm run dev`**: Start development server with hot reload
- **`npm run build`**: Build production-ready application
- **`npm run preview`**: Preview production build locally
- **`npm run lint`**: Run ESLint for code quality
- **`npm run type-check`**: Run TypeScript type checking

## 🔗 Integration with Backend

The frontend integrates with the MedLink backend API and smart contracts:

### API Endpoints
- **Authentication**: `/api/auth/*` - Wallet-based login/logout
- **Users**: `/api/users/*` - User profile management
- **Donors**: `/api/donors/*` - Donor registration and management
- **Organs**: `/api/organs/*` - Organ request and allocation
- **EHR**: `/api/ehr/*` - Electronic health record management
- **Admin**: `/api/admin/*` - Administrative functions

### Smart Contract Interactions
- **AccessControl**: Role management and permissions
- **DonorRegistry**: Donor registration and verification
- **EHRRegistry**: Health record storage and consent
- **OrganAllocation**: Organ matching and allocation

## 🔐 Security Features

### Frontend Security
- **Input Sanitization**: All user inputs are validated and sanitized
- **XSS Protection**: React's built-in XSS protection
- **CSRF Protection**: Token-based request authentication
- **Secure Storage**: Sensitive data encrypted in localStorage

### Blockchain Security
- **Transaction Confirmation**: User approval for all blockchain transactions
- **Gas Estimation**: Accurate gas estimation before transactions
- **Error Handling**: Comprehensive error handling for failed transactions
- **Network Validation**: Ensures correct blockchain network connection

## 📱 Responsive Design

The application is fully responsive with breakpoints:
- **Mobile**: 320px - 767px (sm and below)
- **Tablet**: 768px - 1023px (md)  
- **Desktop**: 1024px+ (lg and above)

### Mobile Optimizations
- **Touch-friendly**: Large tap targets and touch gestures
- **Progressive Web App**: PWA capabilities for mobile installation
- **Offline Support**: Basic offline functionality for critical features
- **Performance**: Optimized bundle sizes and lazy loading

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Deploy to Vercel
1. Connect your GitHub repository to Vercel
2. Configure environment variables in Vercel dashboard
3. Deploy with automatic builds on push

### Deploy to Netlify
1. Build the project: `npm run build`
2. Upload the `dist` folder to Netlify
3. Configure redirects for SPA routing

### Environment-Specific Configurations

#### Development
- **Network**: Ganache local blockchain
- **API**: Local backend server
- **Debug**: Enabled with console logs

#### Staging  
- **Network**: Sepolia testnet
- **API**: Staging backend server
- **Debug**: Enabled with limited logs

#### Production
- **Network**: Ethereum mainnet (future)
- **API**: Production backend server  
- **Debug**: Disabled

## 🧪 Testing

### Unit Testing
```bash
npm run test
```

### E2E Testing
```bash
npm run test:e2e
```

### Component Testing
- **Storybook**: Component development and testing
- **React Testing Library**: Component unit tests
- **Jest**: Test runner and assertions

## 📈 Performance Optimization

### Build Optimizations
- **Code Splitting**: Automatic route-based code splitting
- **Tree Shaking**: Remove unused code from bundles
- **Asset Optimization**: Image compression and lazy loading
- **Bundle Analysis**: Analyze bundle sizes with `npm run analyze`

### Runtime Optimizations
- **React Query**: Intelligent data caching and synchronization
- **Virtual Scrolling**: Handle large datasets efficiently
- **Memoization**: React.memo and useMemo for expensive operations
- **Debouncing**: Reduce API calls for search and form inputs

## 🔍 Monitoring & Analytics

### Error Tracking
- **Sentry Integration**: Real-time error monitoring
- **Error Boundaries**: Graceful error handling in React
- **Console Logging**: Structured logging for debugging

### User Analytics
- **Google Analytics**: User behavior tracking
- **Performance Monitoring**: Core Web Vitals tracking
- **Conversion Tracking**: Track key user actions

## 🤝 Contributing

1. **Fork the repository**
2. **Create feature branch**: `git checkout -b feature/amazing-feature`
3. **Commit changes**: `git commit -m 'Add amazing feature'`
4. **Push to branch**: `git push origin feature/amazing-feature`
5. **Open Pull Request**

### Development Guidelines
- **TypeScript**: Maintain strict type safety
- **Testing**: Write tests for new components
- **Documentation**: Update documentation for new features
- **Code Style**: Follow ESLint and Prettier configurations

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- **Documentation**: Check this README and code comments
- **Issues**: Create GitHub issues for bugs and feature requests
- **Community**: Join our Discord server for discussions

---

**MedLink Frontend** - Revolutionizing healthcare through blockchain technology and user-centric design. 🏥⚡