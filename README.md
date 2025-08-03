# NobleKeys Rental Management System - Backend API

A comprehensive Node.js backend API for the NobleKeys rental management system, featuring role-based authentication, property management, tenant management, and payment processing.

## Features

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (Rental Manager, Accountant)
- Secure password hashing with bcrypt
- Account lockout after failed login attempts
- Session management

### User Management
- Staff registration and login
- Profile management
- User statistics and analytics
- Account activation/deactivation

### Property Management
- Property CRUD operations
- Unit management within properties
- Property statistics and occupancy tracking
- Image and amenity management

### Tenant Management
- Tenant registration and profile management
- Lease management
- Document storage
- Notes and communication tracking

### Payment Processing
- Payment creation and tracking
- Multiple payment types (rent, deposits, fees)
- Payment status management
- Financial reporting and analytics
- Refund processing

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcryptjs
- **Validation**: express-validator
- **Security**: helmet, cors, express-rate-limit
- **Logging**: morgan

## Installation

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- npm or yarn package manager

### Setup Steps

1. **Clone the repository and navigate to backend directory**
   ```bash
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**
   Copy the `.env` file and update the values:
   ```bash
   cp .env.example .env
   ```
   
   Update the following variables in `.env`:
   ```env
   PORT=3000
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/noblekeys_rental
   JWT_SECRET=your_jwt_secret_key_here_change_in_production
   JWT_EXPIRES_IN=7d
   FRONTEND_URL=http://localhost:3000
   BCRYPT_ROUNDS=12
   ```

4. **Start MongoDB**
   Make sure MongoDB is running on your system.

5. **Run the application**
   ```bash
   # Development mode with auto-restart
   npm run dev
   
   # Production mode
   npm start
   ```

6. **Verify installation**
   Visit `http://localhost:3000/api/health` to check if the API is running.

## API Endpoints

### Authentication Routes (`/api/auth`)
- `POST /register` - Register new staff member
- `POST /login` - Login user
- `POST /logout` - Logout user
- `GET /me` - Get current user profile
- `PUT /profile` - Update user profile
- `PUT /change-password` - Change password
- `GET /stats` - Get user statistics (Manager only)

### User Management Routes (`/api/users`)
- `GET /` - Get all users (Manager only)
- `GET /:id` - Get user by ID (Manager only)
- `PUT /:id` - Update user (Manager only)
- `DELETE /:id` - Delete user (Manager only)
- `PUT /:id/activate` - Activate/deactivate user (Manager only)
- `PUT /:id/reset-password` - Reset user password (Manager only)
- `GET /stats/overview` - Get user statistics overview (Manager only)

### Property Management Routes (`/api/properties`)
- `GET /` - Get all properties
- `GET /:id` - Get property by ID
- `POST /` - Create new property (Manager only)
- `PUT /:id` - Update property (Manager only)
- `DELETE /:id` - Delete property (Manager only)
- `POST /:id/units` - Add unit to property (Manager only)
- `PUT /:id/units/:unitId` - Update unit (Manager only)
- `DELETE /:id/units/:unitId` - Remove unit (Manager only)
- `GET /stats/overview` - Get property statistics
- `GET /available-units` - Get all available units

### Tenant Management Routes (`/api/tenants`)
- `GET /` - Get all tenants
- `GET /:id` - Get tenant by ID
- `POST /` - Create new tenant (Manager only)
- `PUT /:id` - Update tenant (Manager only)
- `DELETE /:id` - Delete tenant (Manager only)
- `POST /:id/notes` - Add note to tenant
- `GET /stats/overview` - Get tenant statistics
- `GET /expiring-leases` - Get tenants with expiring leases

### Payment Management Routes (`/api/payments`)
- `GET /` - Get all payments
- `GET /:id` - Get payment by ID
- `POST /` - Create new payment
- `PUT /:id` - Update payment
- `POST /:id/process` - Process payment (Accountant only)
- `POST /:id/refund` - Process refund (Accountant only)
- `POST /:id/notes` - Add note to payment
- `GET /overdue` - Get overdue payments
- `GET /upcoming` - Get upcoming payments
- `GET /stats/financial` - Get financial summary
- `GET /stats/monthly-revenue` - Get monthly revenue statistics
- `GET /tenant/:tenantId` - Get payments by tenant
- `GET /property/:propertyId` - Get payments by property

## Database Schema

### User Model
- Personal information (name, email, phone)
- Authentication (username, password)
- Role (manager, accountant)
- Account status and security features
- Preferences and settings

### Property Model
- Property details (name, type, address)
- Units with individual details
- Amenities and images
- Financial information
- Maintenance records

### Tenant Model
- Personal and contact information
- Employment details
- Lease information
- Emergency contacts
- Documents and notes

### Payment Model
- Payment details (amount, type, due date)
- Status tracking
- Transaction information
- Breakdown of charges
- Refund handling

## Security Features

- **Authentication**: JWT tokens with expiration
- **Authorization**: Role-based access control
- **Password Security**: bcrypt hashing with salt rounds
- **Rate Limiting**: Protection against brute force attacks
- **Account Lockout**: Temporary lockout after failed attempts
- **Input Validation**: Comprehensive validation using express-validator
- **CORS**: Configured for frontend integration
- **Helmet**: Security headers protection

## Development

### Running Tests
```bash
npm test
```

### Code Structure
```
backend/
├── models/          # Database models
├── routes/          # API route handlers
├── middleware/      # Custom middleware
├── server.js        # Main application file
├── package.json     # Dependencies and scripts
└── .env            # Environment variables
```

### Adding New Features
1. Create model in `models/` directory
2. Add routes in `routes/` directory
3. Update server.js to include new routes
4. Add appropriate middleware for authentication/authorization

## Deployment

### Environment Variables for Production
```env
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb://your-production-db-url
JWT_SECRET=your-secure-jwt-secret
FRONTEND_URL=https://your-frontend-domain.com
```

### Production Considerations
- Use a secure JWT secret
- Configure MongoDB with authentication
- Set up proper logging
- Configure reverse proxy (nginx)
- Set up SSL/TLS certificates
- Monitor application performance

## API Response Format

### Success Response
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {
    // Response data
  }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    // Validation errors if applicable
  ]
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.
