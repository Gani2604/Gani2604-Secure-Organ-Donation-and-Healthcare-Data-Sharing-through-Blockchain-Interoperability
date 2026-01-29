# MedLink Backend API

## 🏥 Healthcare Data Management with Blockchain Integration

MedLink Backend API is a comprehensive Node.js/TypeScript server that provides secure healthcare data management through blockchain interoperability. It supports organ donation workflows, electronic health records (EHR) management, zero-knowledge proofs for privacy-preserving verification, and FHIR/HL7 interoperability.

## 🚀 Features

### 🔐 Security & Authentication
- **Wallet-based Authentication**: MetaMask signature verification
- **JWT Token Management**: Secure session handling
- **Role-based Access Control**: Admin, Doctor, Patient roles
- **AES-256-GCM Encryption**: End-to-end data protection
- **Rate Limiting**: DDoS protection and abuse prevention

### 🩺 Healthcare Functionality
- **Donor Registry**: Complete organ donor lifecycle management
- **Organ Allocation**: Blood type compatibility and urgency-based matching
- **EHR Management**: Consent-based electronic health record system
- **Medical Data Encryption**: HIPAA-compliant data protection
- **Audit Trails**: Comprehensive access logging

### 🔗 Blockchain Integration
- **Smart Contract Interaction**: Direct integration with Ethereum/Ganache
- **Event Listening**: Real-time blockchain event monitoring
- **Transaction Management**: Gas optimization and retry logic
- **Data Anchoring**: Immutable proof-of-existence for medical records

### 🔒 Privacy Features
- **Zero-Knowledge Proofs**: Privacy-preserving verification (mock implementation)
- **Selective Data Sharing**: Granular consent management
- **Data Minimization**: Only necessary data exposure
- **Encryption at Rest**: All sensitive data encrypted in database

### 🌐 Interoperability
- **FHIR R4 Support**: Healthcare data standardization
- **HL7 Integration**: Hospital system compatibility (mock)
- **API Standards**: RESTful API design
- **Cross-platform**: Works with web, mobile, and desktop applications

## 📋 Prerequisites

- **Node.js**: v18.0.0 or higher
- **MongoDB Atlas**: Cloud database account
- **Ganache**: Local blockchain for development
- **MetaMask**: Browser wallet for testing

## 🛠️ Installation

### 1. Clone and Setup

```bash
# Navigate to the backend directory
cd backend

# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env
```

### 2. Environment Configuration

Edit `.env` file with your configuration:

```env
# Database
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/medlink

# JWT Authentication
JWT_SECRET=your_super_secure_32_character_secret_key
JWT_EXPIRES_IN=24h

# Blockchain (from Module A deployment)
WEB3_PROVIDER_URL=http://localhost:8545
PRIVATE_KEY=0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce9c46f30d7d21715b23b1d
ACCESS_CONTROL_ADDRESS=0xYourAccessControlAddress
DONOR_REGISTRY_ADDRESS=0xYourDonorRegistryAddress
ORGAN_ALLOCATION_ADDRESS=0xYourOrganAllocationAddress
EHR_REGISTRY_ADDRESS=0xYourEHRRegistryAddress

# Encryption
ENCRYPTION_KEY=32_byte_hex_key_for_aes_256_encryption
ENCRYPTION_IV=16_byte_hex_initialization_vector

# Server
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

### 3. Database Setup

The application will automatically connect to MongoDB Atlas and create necessary collections with proper indexing.

### 4. Blockchain Setup

Ensure your Ganache blockchain from Module A is running:

```bash
# Start Ganache on port 8545
npx ganache-cli --port 8545 --deterministic --accounts 10
```

## 🚀 Usage

### Development Mode

```bash
# Start development server with hot reload
npm run dev
```

### Production Mode

```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

### Testing

```bash
# Run test suite
npm test

# Run with coverage
npm run test:coverage
```

## 📖 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Health Check
```http
GET /health
```

### Authentication Endpoints

#### Generate Nonce
```http
POST /api/auth/nonce
Content-Type: application/json

{
  "walletAddress": "0x742d35Cc8639C95532edBcA1C6a2917234A05631"
}
```

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "walletAddress": "0x742d35Cc8639C95532edBcA1C6a2917234A05631",
  "signature": "0x...",
  "message": "MedLink Authentication Request...",
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+1234567890",
  "role": "patient"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "walletAddress": "0x742d35Cc8639C95532edBcA1C6a2917234A05631",
  "signature": "0x...",
  "message": "MedLink Authentication Request..."
}
```

#### Get Profile
```http
GET /api/auth/profile
Authorization: Bearer <jwt_token>
```

### Donor Management Endpoints

#### Register Donor Pledge
```http
POST /api/donors/pledge
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "name": "John Doe",
  "age": 28,
  "bloodType": 0,
  "organs": [2],
  "medicalHistory": "No significant medical history",
  "contactInfo": "john@example.com",
  "emergencyContact": {
    "name": "Jane Doe",
    "phone": "+1234567890",
    "relation": "Spouse"
  }
}
```

#### Verify Donor (Admin Only)
```http
PUT /api/donors/{donorAddress}/verify
Authorization: Bearer <admin_jwt_token>
Content-Type: application/json

{
  "notes": "Medical verification completed successfully"
}
```

### Organ Request Endpoints

#### Create Organ Request
```http
POST /api/requests
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "organType": 2,
  "bloodType": 0,
  "urgency": 3,
  "medicalReport": "Patient requires urgent kidney transplant..."
}
```

### EHR Management Endpoints

#### Upload EHR
```http
POST /api/ehr/upload
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "title": "Blood Test Results - December 2024",
  "description": "Complete blood panel with all markers",
  "category": "lab_results",
  "medicalData": {
    "labResults": [
      {
        "test": "Hemoglobin",
        "value": "14.5",
        "unit": "g/dL",
        "normalRange": "13.8-17.2",
        "date": "2024-12-10"
      }
    ]
  }
}
```

#### Grant EHR Access
```http
POST /api/ehr/consent/grant
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "doctorAddress": "0x..."
}
```

### Matching Endpoints

#### Propose a Match (off-chain scoring)
```http
POST /api/match/propose
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "requestId": 1,
  "donorAddress": "0x..."
}
```

#### Approve a Match (on-chain)
```http
POST /api/match/approve
Authorization: Bearer <admin_jwt_token>
Content-Type: application/json

{
  "requestId": 1,
  "donorAddress": "0x...",
  "adminAddress": "0x..."
}
```

### Transaction Endpoint

#### Get Transaction Status
```http
GET /api/tx/{hash}
Authorization: Bearer <jwt_token>
```
Response contains success flag, gasUsed, and blockNumber when mined.

### Zero-Knowledge Proof Endpoints

#### Generate ZK Proof
```http
POST /api/zkp/generate
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "proofType": "eligibility",
  "data": {
    "age": 25,
    "bloodType": 0
  }
}
```

### FHIR Interoperability Endpoints

#### Convert to FHIR Format
```http
POST /api/fhir/convert
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "ehrRecordId": "64f8a1b2c3d4e5f6a7b8c9d0"
}
```

### Admin Endpoints

#### Dashboard Statistics
```http
GET /api/admin/dashboard
Authorization: Bearer <admin_jwt_token>
```

#### Assign User Role
```http
PUT /api/admin/users/{walletAddress}/role
Authorization: Bearer <admin_jwt_token>
Content-Type: application/json

{
  "role": "doctor",
  "hospitalId": "HOSP001"
}
```

## 🔒 Security Features

### Encryption Standards
- **AES-256-GCM**: Symmetric encryption for medical data
- **JWT**: Secure token-based authentication
- **Bcrypt**: Password hashing (if applicable)
- **HTTPS**: All production traffic encrypted

### Access Controls
- **Role-based Permissions**: Granular access control
- **Wallet Signature Verification**: Cryptographic authentication
- **Rate Limiting**: API abuse protection
- **Input Validation**: SQL injection and XSS prevention

### Privacy Protection
- **Data Minimization**: Only necessary data collected
- **Consent Management**: Patient-controlled data sharing
- **Audit Logging**: Complete access trail
- **Right to Deletion**: GDPR compliance features

## 🧪 Testing

### Test Categories
- **Unit Tests**: Individual component testing
- **Integration Tests**: API endpoint testing
- **Security Tests**: Vulnerability scanning
- **Performance Tests**: Load and stress testing

### Running Tests

```bash
# All tests
npm test

# Specific test file
npm test -- auth.test.js

# Watch mode
npm test -- --watch

# Coverage report
npm run test:coverage
```

## 📊 Monitoring & Logging

### Logging Levels
- **Error**: System errors and failures
- **Warn**: Important notices and warnings
- **Info**: General application information
- **Debug**: Detailed diagnostic information

### Log Categories
- **API Requests**: HTTP request/response logging
- **Authentication**: Login/logout events
- **Blockchain**: Transaction and event logging
- **Database**: Query performance and errors
- **Security**: Suspicious activity detection

### Log Files
```
logs/
├── medlink-combined.log    # All logs
├── medlink-error.log       # Error logs only
├── medlink-exceptions.log  # Uncaught exceptions
└── medlink-rejections.log  # Unhandled rejections
```

## 🧩 Event Indexer

The backend runs a lightweight event indexer that:

- Tracks key contract events (DonorRegistered, OrganRequestCreated, OrganMatched, EHRUploaded, ConsentGranted/Revoked)
- Stores them in MongoDB collection `EventLog` with a last processed block cursor in `IndexState`
- Starts automatically on server boot and processes new blocks in batches

Environment variables (optional):

```
INDEXER_INTERVAL_MS=5000
INDEXER_BLOCK_BATCH=100
```

## 🐳 Docker Deployment

### Dockerfile
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 5000
CMD ["npm", "start"]
```

### Docker Compose
```yaml
version: '3.8'
services:
  medlink-api:
    build: .
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=${MONGODB_URI}
    depends_on:
      - ganache
  
  ganache:
    image: trufflesuite/ganache:latest
    ports:
      - "8545:8545"
```

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | development | No |
| `PORT` | Server port | 5000 | No |
| `MONGODB_URI` | MongoDB connection string | - | Yes |
| `JWT_SECRET` | JWT signing secret | - | Yes |
| `WEB3_PROVIDER_URL` | Blockchain RPC URL | http://localhost:8545 | Yes |
| `ENCRYPTION_KEY` | AES encryption key | - | Yes |

### Rate Limiting
```javascript
// Default configuration
const rateLimitConfig = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // requests per window
  message: "Too many requests"
};
```

## 🚨 Error Handling

### Error Response Format
```json
{
  "success": false,
  "message": "Human readable error message",
  "code": "ERROR_CODE",
  "details": {
    "field": "validation error details"
  },
  "timestamp": "2024-12-10T10:30:00.000Z"
}
```

### Common Error Codes
- `VALIDATION_ERROR`: Input validation failed
- `AUTHENTICATION_FAILED`: Invalid credentials
- `AUTHORIZATION_DENIED`: Insufficient permissions
- `BLOCKCHAIN_ERROR`: Smart contract interaction failed
- `ENCRYPTION_ERROR`: Data encryption/decryption failed

## 🔄 Development Workflow

### Git Hooks
```bash
# Install husky for git hooks
npm install --save-dev husky

# Pre-commit: lint and test
npm run lint && npm test
```

### Code Style
- **ESLint**: Code quality enforcement
- **Prettier**: Code formatting
- **TypeScript**: Type safety
- **JSDoc**: Documentation standards

## 📈 Performance Optimization

### Database Optimization
- **Indexing**: Proper database indexes
- **Connection Pooling**: Efficient connection management
- **Query Optimization**: Minimized database queries
- **Caching**: Redis integration ready

### API Optimization
- **Compression**: GZIP response compression
- **Pagination**: Large dataset handling
- **Field Selection**: Minimal data transfer
- **Batch Operations**: Bulk processing support

## 🔍 Troubleshooting

### Common Issues

#### MongoDB Connection Failed
```bash
# Check connection string
echo $MONGODB_URI

# Test connection
mongosh "$MONGODB_URI"
```

#### Blockchain Connection Failed
```bash
# Check Ganache is running
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
  http://localhost:8545
```

#### JWT Token Invalid
```bash
# Verify JWT secret is set
echo $JWT_SECRET | wc -c  # Should be > 32 characters
```

### Debug Mode
```bash
# Enable debug logging
DEBUG=medlink:* npm run dev
```

## 🤝 Contributing

### Development Setup
1. Fork the repository
2. Create a feature branch
3. Install dependencies: `npm install`
4. Run tests: `npm test`
5. Submit pull request

### Code Standards
- Follow TypeScript best practices
- Write comprehensive tests
- Document new features
- Follow conventional commit messages

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🆘 Support

### Documentation
- **API Reference**: Complete endpoint documentation
- **Code Examples**: Sample implementations
- **Integration Guides**: Step-by-step tutorials

### Contact
- **Issues**: GitHub Issues for bug reports
- **Discussions**: GitHub Discussions for questions
- **Email**: medlink-support@example.com

---

## 🎉 Module B Status: Complete

### ✅ Implemented Features
- ✅ **TypeScript Backend**: Fully typed Node.js/Express server
- ✅ **MongoDB Integration**: Atlas cloud database with Mongoose ODM
- ✅ **Blockchain Integration**: Web3/Ethers.js smart contract interaction
- ✅ **Wallet Authentication**: MetaMask signature verification
- ✅ **JWT Security**: Token-based session management
- ✅ **Data Encryption**: AES-256-GCM medical data protection
- ✅ **Role-based Access**: Admin/Doctor/Patient permissions
- ✅ **API Validation**: Comprehensive input validation
- ✅ **Security Middleware**: Rate limiting, CORS, sanitization
- ✅ **Logging System**: Winston-based structured logging
- ✅ **Error Handling**: Graceful error management
- ✅ **Health Monitoring**: System status endpoints

### 🚀 Ready for Integration
The MedLink Backend API is now ready for:
1. **Frontend Integration** (React/Vue.js dashboard)
2. **Mobile App Integration** (React Native/Flutter)
3. **External System Integration** (Hospital APIs)
4. **Production Deployment** (Docker/Kubernetes)

---

*MedLink Backend API - Secure Healthcare Data Management through Blockchain Technology* 🏥🔗