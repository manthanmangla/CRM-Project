# CRM System - Complete Lead Management Solution

A comprehensive Customer Relationship Management system built with Node.js, React, and PostgreSQL. Features role-based access control, lead management, batch processing, and real-time notifications.

## 🚀 Features

### Core Functionality
- **Role-based Authentication**: Sales, Admin, OPS, and Accounts departments
- **Lead Management**: Upload, assign, track, and manage leads through the entire sales pipeline
- **Batch Management**: Organize leads into batches with pricing and scheduling
- **Proof Upload System**: Screenshot and document verification with file validation
- **Real-time Notifications**: Activity tracking and status updates
- **Advanced Search & Filtering**: Global search with multiple filter options

### Department-Specific Dashboards
- **Admin Dashboard**: Global oversight, user management, batch control, caller management
- **Sales Dashboard**: Lead assignment, status updates, proof uploads, daily tracking
- **OPS Dashboard**: Lead processing, group management, fake lead notifications
- **Accounts Dashboard**: Payment verification, proof review, fraud detection

## 🛠 Tech Stack

### Backend
- **Node.js** with Express.js
- **Prisma ORM** for database management
- **PostgreSQL** (Neon database)
- **JWT** for authentication
- **Multer** for file uploads
- **bcrypt** for password encryption

### Frontend
- **React 18** with modern hooks
- **Tailwind CSS** for styling
- **Axios** for API communication
- **React Router** for navigation
- **Lucide React** for icons

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- **Node.js** (v16 or higher)
- **npm** or **yarn**
- **PostgreSQL** database (or Neon account)
- **Git**

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd crm-system
```

### 2. Backend Setup

#### Navigate to server directory
```bash
cd server
```

#### Install dependencies
```bash
npm install
```

#### Environment Configuration
Create a `.env` file in the server directory:
```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/crm_db"

# JWT Secret (generate a secure random string)
JWT_SECRET="your-super-secure-jwt-secret-key-here"

# Server Configuration
PORT=5000
NODE_ENV=development

# Client URL for CORS
CLIENT_URL=http://localhost:3000
```

#### Database Setup
```bash
# Generate Prisma client
npx prisma generate

# Push schema to database (creates tables)
npx prisma db push

# Optional: Open Prisma Studio to view data
npx prisma studio
```

### 3. Frontend Setup

#### Navigate to client directory (from root)
```bash
cd client
```

#### Install dependencies
```bash
npm install
```

### 4. Start the Application

#### Terminal 1 - Start Backend Server
```bash
cd server
npm run dev
```
Backend will run on `http://localhost:5000`

#### Terminal 2 - Start Frontend Development Server
```bash
cd client
npm run dev
```
Frontend will run on `http://localhost:3000`

## 🗄 Database Schema

The system uses the following main entities:

### Users
- Authentication and role management
- Departments: SALES, ADMIN, OPS, ACCOUNTS
- Approval workflow for new registrations

### Leads
- Complete lead lifecycle management
- Status tracking from FRESH to SUCCESS/FAKE
- Assignment to sales representatives
- Proof and verification system

### Batches
- Lead organization and pricing
- Batch-level management and reporting

### Activities
- Comprehensive audit trail
- Real-time activity tracking

## 👥 User Roles & Permissions

### Admin
- Global system oversight
- User approval and management
- Batch creation and management
- Caller management and assignment
- Global search and reporting
- Lead reassignment and status override

### Sales
- View assigned leads
- Update lead status and comments
- Upload proof documents
- Track daily performance
- Close successful leads

### OPS
- Review successful leads
- Add leads to groups
- Manage fake lead notifications
- Process lead verification

### Accounts
- Payment verification
- Proof document review
- Mark leads as fake with reasons
- Financial validation

## 🔐 Authentication Flow

1. **Registration**: Users sign up with department selection
2. **Admin Approval**: New users require admin approval (except admin users)
3. **Login**: Email/password authentication with JWT tokens
4. **Role-based Routing**: Automatic redirection to department dashboard
5. **Session Management**: 8-hour token expiration with logout functionality

## 📁 Project Structure

```
crm-system/
├── server/                 # Backend application
│   ├── prisma/            # Database schema and migrations
│   │   └── schema.prisma  # Prisma schema definition
│   ├── routes/            # API route handlers
│   │   ├── auth.js        # Authentication routes
│   │   ├── admin.js       # Admin dashboard routes
│   │   ├── sales.js       # Sales dashboard routes
│   │   ├── ops.js         # OPS dashboard routes
│   │   ├── accounts.js    # Accounts dashboard routes
│   │   └── leads.js       # Lead management routes
│   ├── middleware/        # Custom middleware
│   │   └── auth.js        # Authentication middleware
│   ├── uploads/           # File upload directory
│   ├── server.js          # Main server file
│   ├── package.json       # Backend dependencies
│   └── .env              # Environment variables
├── client/                # Frontend application
│   ├── src/
│   │   ├── components/    # Reusable React components
│   │   ├── contexts/      # React context providers
│   │   ├── pages/         # Page components
│   │   ├── App.jsx        # Main App component
│   │   └── main.jsx       # React entry point
│   ├── public/            # Static assets
│   ├── package.json       # Frontend dependencies
│   └── tailwind.config.js # Tailwind configuration
└── README.md              # This file
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Admin Routes
- `GET /api/admin/dashboard` - Dashboard statistics
- `GET /api/admin/search` - Global lead search
- `GET /api/admin/batches` - Batch management
- `GET /api/admin/callers` - Caller management
- `GET /api/admin/pending-users` - User approvals

### Sales Routes
- `GET /api/sales/leads` - Get assigned leads
- `PUT /api/sales/leads/:id` - Update lead status
- `POST /api/sales/leads/:id/proof` - Upload proof
- `POST /api/sales/leads/:id/close-success` - Close as success

### OPS Routes
- `GET /api/ops/leads` - Get leads for processing
- `PUT /api/ops/leads/:id/status` - Update OPS status
- `GET /api/ops/notifications` - Get notifications

### Accounts Routes
- `GET /api/accounts/leads` - Get leads for verification
- `PUT /api/accounts/leads/:id/status` - Update account status
- `PUT /api/accounts/leads/:id/mark-fake` - Mark as fake

## 🎨 UI/UX Features

- **Modern Design**: Clean, professional interface with Tailwind CSS
- **Responsive Layout**: Optimized for desktop, tablet, and mobile
- **Color-coded Status**: Visual status indicators throughout the system
- **Interactive Elements**: Hover states, transitions, and micro-interactions
- **File Upload**: Drag-and-drop proof upload with validation
- **Real-time Updates**: Live status updates and notifications
- **Search & Filter**: Advanced filtering with multiple criteria

## 🚀 Deployment

### Backend Deployment
1. Set up PostgreSQL database (Neon, Railway, or similar)
2. Update DATABASE_URL in production environment
3. Deploy to Heroku, Railway, or similar platform
4. Run `npx prisma db push` in production

### Frontend Deployment
1. Build the React application: `npm run build`
2. Deploy to Netlify, Vercel, or similar platform
3. Update API base URL for production

## 🐛 Troubleshooting

### Common Issues

**Database Connection Error**
- Verify DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check network connectivity

**Authentication Issues**
- Verify JWT_SECRET is set
- Check token expiration
- Clear browser localStorage

**File Upload Problems**
- Check uploads directory permissions
- Verify file size limits
- Ensure supported file types

**CORS Errors**
- Update CLIENT_URL in server .env
- Check frontend proxy configuration

## 📝 Development Notes

### Adding New Features
1. Update Prisma schema if database changes needed
2. Run `npx prisma db push` to apply changes
3. Add API routes in appropriate route files
4. Update frontend components and pages
5. Test thoroughly across all user roles

### Code Style
- Use ESLint and Prettier for consistent formatting
- Follow React best practices and hooks patterns
- Implement proper error handling
- Add comprehensive logging

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the API documentation

---

**Built with ❤️ using Node.js, React, and PostgreSQL**

admin@crm.com
123456

npx prisma generate
npx prisma migrate dev
npx prisma studio
# CRM-Project
