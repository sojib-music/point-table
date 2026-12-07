# Master Development Prompt: TechXZone

> **Project Title:** TechXZone — Premium E-Commerce & AI Gadget Store  
> **Target URL:** `https://www.techxzone.shop/`  
> **Detected System Requirements:** Forms (`true`), Authentication (`true`), Search (`false` - *Will implement advanced semantic filtering instead*), File Uploads (`true`)

---

## 1. Project Overview & Objective

**TechXZone** is a cutting-edge, high-conversion e-commerce platform specializing in next-generation consumer electronics, smart home automation devices, and AI-powered hardware. The platform must deliver an immersive, futuristic UI/UX with lightning-fast load times, secure checkout workflows, role-based access control (RBAC), and multi-vendor/product-management capabilities via file uploads.

---

## 2. Technology Stack

### Frontend
* **Framework:** Next.js 14+ (App Router for optimal SEO and server-side rendering)
* **Styling:** Tailwind CSS + Framer Motion (for futuristic micro-interactions and animations)
* **State Management:** Zustand (cart, user session, UI states)
* **Forms & Validation:** React Hook Form + Zod
* **Icons:** Lucide React / Tabler Icons

### Backend & API
* **Runtime:** Node.js with Next.js Server Actions / API Routes
* **Authentication:** NextAuth.js v5 (Auth.js) supporting Credentials, Google, and GitHub OAuth
* **Payment Gateway:** Stripe API (Subscriptions, One-time payments, Webhooks)

### Database & Storage
* **Database:** PostgreSQL (Hosted on Neon or Supabase)
* **ORM:** Prisma ORM
* **File Storage:** AWS S3 or Cloudinary (for product images, user avatars, and downloadable software/manuals)

### DevOps & Deployment
* **Hosting:** Vercel (Frontend & Serverless Functions)
* **CI/CD:** GitHub Actions (Automated linting, testing, and deployment)
* **Monitoring:** Sentry (Error tracking) + Vercel Analytics

---

## 3. Database Schema (Prisma Schema Specification)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  CUSTOMER
  ADMIN
  VENDOR
}

enum OrderStatus {
  PENDING
  PAID
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
}

model User {
  id            String    @id @default(cuid())
  name          String?
  email         String    @unique
  emailVerified DateTime?
  image         String?
  password      String?
  role          Role      @default(CUSTOMER)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  accounts      Account[]
  sessions      Session[]
  orders        Order[]
  reviews       Review[]
  cart          Cart?
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
}

model Session {
   id           String   @id @default(cuid())
   sessionToken String   @unique
   userId       String
   expires      DateTime
   user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model Product {
  id          String      @id @default(cuid())
  name        String
  slug        String      @unique
  description String      @db.Text
  price       Decimal     @db.Decimal(10, 2)
  stock       Int         @default(0)
  images      String[]    // Cloudinary/S3 URLs via upload feature
  category    String
  aiFeatures  String[]    // Highlights AI capabilities of the gadget
  isFeatured  Boolean     @default(false)
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt

  orderItems  OrderItem[]
  reviews     Review[]
  cartItems   CartItem[]
}

model Cart {
  id        String     @id @default(cuid())
  userId    String     @unique
  user      User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  items     CartItem[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt
}

model CartItem {
  id        String   @id @default(cuid())
  cartId    String
  cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  quantity  Int      @default(1)
}

model Order {
  id            String      @id @default(cuid())
  userId        String
  user          User        @relation(fields: [userId], references: [id])
  status        OrderStatus @default(PENDING)
  totalAmount   Decimal     @db.Decimal(10, 2)
  stripeSession String?     @unique
  shippingAddr  Json
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt

  items         OrderItem[]
}

model OrderItem {
  id        String  @id @default(cuid())
  orderId   String
  order     Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId String
  product   Product @relation(fields: [productId], references: [id])
  quantity  Int
  price     Decimal @db.Decimal(10, 2)
}

model Review {
  id        String   @id @default(cuid())
  rating    Int      // 1 to 5
  comment   String   @db.Text
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
}
```

---

## 4. Core Features & Functional Requirements

### 1. Authentication System (`Auth=true`)
* Secure credential sign-up and login with hashed passwords (`bcryptjs`).
* Social login integration (Google, GitHub) via NextAuth.
* Protected routes utilizing middleware for `/admin`, `/dashboard`, and `/checkout`.
* Password reset flow via secure email tokens.

### 2. File Upload Infrastructure (`Uploads=true`)
* **Admin/Vendor Portal:** Multi-image drag-and-drop uploader for adding and updating product galleries.
* **User Profile:** Avatar upload functionality.
* **Validation:** Strict client-side and server-side file type restrictions (JPEG, PNG, WebP) and size limits (max 5MB) processed through Cloudinary/S3 SDKs.

### 3. Dynamic Forms & Validations (`Forms=true`)
* **Checkout Form:** Multi-step form capturing shipping, billing, and payment details with real-time Zod validation.
* **Product Management Form:** Dynamic form for adding AI gadget specs, categories, pricing, inventory stock, and image arrays.
* **Customer Support / Contact Form:** Form with spam protection (Turnstile/reCAPTCHA) and automated confirmation emails.
* **Product Review Form:** Interactive star-rating submission form.

### 4. E-Commerce Core & Checkout
* Real-time shopping cart management synchronized with Zustand and Prisma backend.
* Stripe Webhook integration to update `Order` status asynchronously upon successful payment.
* User Order History dashboard showing tracking info and digital invoices.

---

## 5. Execution Roadmap for AI Code Generation

When executing code generation based on this prompt, follow this modular sequence:
1. **Phase 1:** Initialize Next.js project structure, install dependencies, configure Tailwind, and set up Prisma DB connection.
2. **Phase 2:** Implement NextAuth setup and Prisma user/session models.
3. **Phase 3:** Build reusable UI components (Buttons, Modals, Inputs, File Uploader).
4. **Phase 4:** Develop Product Catalog, Cart system, and Stripe Checkout API routes.
5. **Phase 5:** Build Admin Dashboard for product creation, file uploads, and order fulfillment.
6. **Phase 6:** Polish UI/UX with Framer Motion transitions, dark/neon theme optimization, and responsive design checks.
