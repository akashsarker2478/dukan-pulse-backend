# DokanPulse — Multi-Tenant Retail POS, Inventory & Credit (Due) Management SaaS

> Smart POS, Real Profit & Due Tracking for Local Businesses. Built as a production-grade, secure multi-tenant B2B SaaS platform.

---

## 🚀 Key Architectural Highlights & Tech Stack

* **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Shadcn UI, Dual-Language (EN / বাংলা) Toggle via JSON Dictionaries.
* **Backend:** Express.js, TypeScript, Node.js.
* **Database & ORM:** PostgreSQL, Prisma ORM (with ACID-compliant `$transaction` for POS stock safety).
* **Authentication & Security:** JWT-based hybrid token system (Access Tokens in body, Refresh Tokens in `HttpOnly` cookies) with Role-Based Access Control (SUPER_ADMIN, MERCHANT, STAFF).
* **AI Integration:** Gemini AI API for smart product entry assistance and business insights.

---

## 👥 User Roles & Access Control (RBAC)

1. **SUPER_ADMIN:** Platform gatekeeper. Manages merchant accounts and store onboarding requests. Has no visibility into private store inventories, buy prices, or net profits.
2. **MERCHANT:** Store owner. Manages multiple stores, creates staff/cashiers, and views complete business analytics and net profit.
3. **STAFF:** Cashier/Salesman. Operates the store POS counter. Restricted from viewing product buy prices or store net profits.

---

## 🗄️ Database Schema Overview (7 Core Tables)

* **users:** Manages multi-role users (SUPER_ADMIN, MERCHANT, STAFF) and statuses (PENDING, ACTIVE, BLOCKED).
* **stores:** Multi-tenant store entities tied to merchant owners with individual approval statuses.
* **categories:** Product categorization mapped per store.
* **products:** Inventory items with `buyPrice`, `sellPrice`, stock levels, and low-stock thresholds.
* **orders:** POS sales invoices tracking subtotal, VAT, discount, payment methods, and due tracking (`dueDate`, `dueAmount`).
* **order_items:** Line items per order capturing historical `unitBuyPrice` and `unitSellPrice`.
* **notifications:** Unified notification center for store requests, approval updates, due alerts, and low-stock warnings.

---
## 📡 Implemented API Endpoints

**Base URL:** `/api/v1`

### **Authentication (`/api/v1/auth`)**
- `POST /api/v1/auth/register-merchant` - Register a new merchant account and initialize store
- `POST /api/v1/auth/login` - Authenticate user and issue Access & Refresh tokens
- `GET /api/v1/auth/me` - Get user profile route.
- `POST /api/v1/auth/refresh-token` — Verifies the `refreshToken` cookie, checks user account status, and issues a new `accessToken` cookie.
- `POST /api/v1/auth/logout` — Clears `accessToken` and `refreshToken` cookies to log out the user.

### **Store Management (`/api/v1/stores`)**
- `POST /api/v1/stores` - Submit a new store creation request (`status: PENDING`) *(Merchant only)*

- `GET /api/v1/stores/my` - Retrieve logged-in merchant's stores with optional status filtering (`?status=PENDING|ACTIVE|BLOCKED`) *(Merchant only)*
- `PATCH /api/v1/stores/:id` - Update store settings (`name`, `address`, `phone`, `logo`, `vatRate`) with ownership check *(Merchant only)*

- `GET /api/v1/stores/:id` - Retrieve a single store's details by ID with ownership verification *(Merchant only)*

### **Admin Moderation (`/api/v1/admin`)**
- `GET /api/v1/admin/merchants` - Retrieve all merchants with optional status filtering (`?status=PENDING|ACTIVE|BLOCKED`) *(Super Admin only)*

- `PATCH /api/v1/admin/merchants/:id/status` - Approve (`ACTIVE`) or block (`BLOCKED`) a merchant and synchronize their store status *(Super Admin only)*

- `GET /api/v1/admin/stores` - Retrieve all stores with optional status filtering (`?status=PENDING|ACTIVE|BLOCKED`) and owner details *(Super Admin only)*

- `PATCH /api/v1/admin/stores/:id/status` - Update store status to `ACTIVE` or `BLOCKED` (requires owner to be `ACTIVE` when activating) and return `previousStatus` *(Super Admin only)*

- `GET /api/v1/admin/stats` - Retrieve platform-wide overview statistics for the admin panel *(Super Admin only)*

### **Category Management (`/api/v1/stores/:storeId/categories`)**
- `POST /api/v1/stores/:storeId/categories` - Create a new category within a store with unique name check per store (`@@unique([storeId, name])`) and active store/user access verification *(Merchant or Staff)*

- `GET /api/v1/stores/:storeId/categories` - Retrieve all categories belonging to a specific store with store access and active status verification *(Merchant or Staff)*

- `PATCH /api/v1/stores/:storeId/categories/:categoryId`- Update a category's name within a store after verifying store access, category existence, and duplicate name check *(Merchant or Staff)*

- `DELETE /api/v1/stores/:storeId/categories/:categoryId`- Delete a category from a store after store access and existence checks *(Merchant or Staff)*

### **Product Management (`/api/v1/stores/:storeId/products`)**
- `POST /api/v1/stores/:storeId/products` - Create a new product under a store with category validation and store-scoped unique SKU check *(Merchant & Staff)*

- `GET /api/v1/stores/:storeId/products` - Retrieve store products with pagination (`?page=1&limit=10`), search (`?search=`), and category filtering (`?categoryId=`), masking `buyPrice` and inactive items for `STAFF` *(Merchant & Staff)*

- `GET /api/v1/stores/:storeId/products/:productId` - Retrieve a single store-scoped product with category details, masking `buyPrice` and inactive items for `STAFF` *(Merchant & Staff)*

- `PATCH /api/v1/stores/:storeId/products/:productId` - Update product details with store-scoped category and unique SKU validation, `sellPrice >= buyPrice` check, and `buyPrice` restriction for `STAFF` *(Merchant & Staff)*

- `GET /api/v1/stores/:storeId/products/low-stock` - Retrieve active low-stock products (`stock <= lowStockThreshold`) ordered by lowest stock first with category details, masking `buyPrice` for `STAFF` *(Merchant & Staff)*

- `DELETE /api/v1/stores/:storeId/products/:productId` - Soft-delete a store product by setting `isActive` to `false` *(Merchant only)*

### **Staff Management (`/api/v1/stores/:storeId/staff`)**
- `POST /api/v1/stores/:storeId/staff` - Create a new `STAFF` account under a store with Zod validation, duplicate email check, bcrypt password hashing, and store/merchant context in response *(Merchant only)*

- `GET /api/v1/stores/:storeId/staff` - Retrieve all `STAFF` members belonging to a store without exposing `password` *(Merchant only)*

- `GET /api/v1/stores/:storeId/staff/:staffId` - Retrieve a single store-scoped `STAFF` member's details without `password` *(Merchant only)*

- `PATCH /api/v1/stores/:storeId/staff/:staffId` - Update a store staff member's profile details (`name`, `email`, `phone`) with duplicate email validation *(Merchant only)*

- `PATCH /api/v1/stores/:storeId/staff/:staffId/status` - Toggle a store staff member's status between `ACTIVE` and `BLOCKED` *(Merchant only)*

### **Order Management (`/api/v1/stores/:storeId/orders`)**

- `POST /api/v1/stores/:storeId/orders` - Create a new POS order inside a `prisma.$transaction` with server-side discount, VAT, and total calculation, atomic product stock decrement, payment recording, due-order validation (`dueDate` and customer info when `dueAmount > 0`), and role-based `unitBuyPrice` masking *(Merchant & Staff)*

- `GET /api/v1/stores/:storeId/orders` - Retrieve paginated store orders with search (`invoiceNumber`, `customerName`, `customerPhone`), filtering (`paymentMethod`, `status`, `hasDue`), and `+06:00` day-range filtering (`from`, `to`) *(Merchant & Staff)*

- `GET /api/v1/stores/:storeId/orders/:orderId` - Retrieve a single store-scoped order with store invoice details, order items (with `unitBuyPrice` hidden for `STAFF`), and payment history *(Merchant & Staff)*

- `POST /api/v1/stores/:storeId/orders/:orderId/payments` - Collect partial or full due payment for a store order inside a `prisma.$transaction` with `dueAmount` overflow protection, atomic `paidAmount`/`dueAmount` updates, and payment audit history *(Merchant & Staff)*

### **Due Management (`/api/v1/stores/:storeId/dues`)**

- `GET /api/v1/stores/:storeId/dues` - Retrieve paginated store due receivables (`dueAmount > 0`) sorted by earliest `dueDate`, with `dueSoon=true` (due within 2 days or overdue) filter, multi-field search (`invoiceNumber`, `customerName`, `customerPhone`), and aggregated `totalDueAmount` summary *(Merchant & Staff)*

### **Dashboard (`/api/v1/stores/:storeId/dashboard`)**

- `GET /api/v1/stores/:storeId/dashboard` - Retrieve store-scoped dashboard analytics with role-based response shaping (`MERCHANT` vs `STAFF`), using `+06:00` (Asia/Dhaka) boundaries and historical `OrderItem` pricing for profit calculation *(Merchant & Staff)*

### **Notifications (`/api/v1/notifications`)**

- `GET /api/v1/notifications` - Retrieve paginated notifications and `unreadCount` for the logged-in user, with `isRead` (`true`/`false`) filtering *(Authenticated Users)*
- `PATCH /api/v1/notifications/read-all` - Mark all unread notifications for the logged-in user as read *(Authenticated Users)*
- `PATCH /api/v1/notifications/:id/read` - Mark a specific notification as read *(Authenticated Users)*

## 📂 Project Structure

```text
src/
├── app/
│   ├── modules/            # Modular architecture (auth, stores, products, orders, dues, admin)
│   └── middlewares/        # Auth guards, RBAC, and error handlers
├── config/                 # Centralized environment configurations
├── shared/                 # Reusable utilities (catchAsync, sendResponse, jwtHelper)
├── app.ts                  # Express application setup
└── server.ts               # Server entry point & database connection
```

---

## ⚙️ Getting Started & Installation

### **1. Clone the repository**
```bash
git clone <https://github.com/akashsarker2478/dukan-pulse-backend.git>
cd dukanpulse-backend
```

### **2. Install dependencies**
```bash
npm install
```

### **3. Configure Environment Variables**
Create a `.env` file in the root directory and add the following:
```env
PORT=5000
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/dokan_pulse?schema=public"
NODE_ENV=development
BCRYPT_SALT_ROUNDS=12
JWT_ACCESS_SECRET=your_super_secret_access_key
JWT_REFRESH_SECRET=your_super_secret_refresh_key
JWT_ACCESS_EXPIRES_IN=1d
JWT_REFRESH_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key
```

### **4. Run migrations & start server**
```bash
npx prisma migrate dev
npm run dev
```

---

## 📄 License & Contributing

* **License:** Developed as a production-grade B2B SaaS platform. All rights reserved.
* **Contributing:** Contributions, issues, and feature requests are welcome!

---

*Built with ❤️ for local retail businesses.*