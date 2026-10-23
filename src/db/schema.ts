import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Users Table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID or generated user ID
  email: text('email').notNull().unique(),
  displayName: text('display_name'),
  passwordHash: text('password_hash'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 2. Seller Profiles Table
export const sellerProfiles = pgTable('seller_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  storeName: text('store_name').notNull(),
  sellerName: text('seller_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  gstin: text('gstin'),
  warehousePincode: text('warehouse_pincode'),
  city: text('city'),
  tier: text('tier').default('Multi-Channel Pro'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 3. Products Table
export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: text('product_id').notNull(),
  name: text('name').notNull(),
  title: text('title'),
  sku: text('sku').notNull(),
  barcode: text('barcode'),
  brand: text('brand'),
  category: text('category').notNull(),
  price: text('price').notNull(), // Formatted e.g. '₹1,499'
  numericPrice: numeric('numeric_price', { precision: 10, scale: 2 }),
  costPrice: text('cost_price'),
  numericCostPrice: numeric('numeric_cost_price', { precision: 10, scale: 2 }),
  stock: integer('stock').notNull().default(0),
  status: text('status').notNull().default('Active'),
  description: text('description'),
  imageUrl: text('image_url'),
  images: text('images'), // JSON string array of URLs
  weight: text('weight'), // in grams or kg
  dimensions: text('dimensions'), // JSON string: { length, width, height, unit }
  taxInfo: text('tax_info'), // JSON string: { hsnCode, gstRate }
  variants: text('variants'), // JSON string array of variants
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 4. Inventory Table
export const inventory = pgTable('inventory', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  invId: text('inv_id').notNull(),
  sku: text('sku').notNull(),
  product: text('product').notNull(),
  totalStock: integer('total_stock').notNull().default(0),
  available: integer('available').notNull().default(0),
  reserved: integer('reserved').notNull().default(0),
  marketplace: text('marketplace').notNull().default('All Channels'),
  status: text('status').notNull().default('In Stock'),
  category: text('category'),
  unitPrice: text('unit_price'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 5. Orders Table
export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: text('order_id').notNull(),
  product: text('product').notNull(),
  marketplace: text('marketplace').notNull(),
  customer: text('customer').notNull(),
  customerEmail: text('customer_email'),
  amount: text('amount').notNull(),
  numericAmount: numeric('numeric_amount', { precision: 10, scale: 2 }).notNull(),
  date: text('date').notNull(),
  status: text('status').notNull().default('Pending'),
  shippingAddress: text('shipping_address'),
  shippingCarrier: text('shipping_carrier'),
  trackingNumber: text('tracking_number'),
  quantity: integer('quantity').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 6. Order Items Table
export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderRefId: integer('order_ref_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: text('product_id'),
  sku: text('sku'),
  name: text('name').notNull(),
  quantity: integer('quantity').notNull().default(1),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// 7. Marketplace Connections Table
export const marketplaceConnections = pgTable('marketplace_connections', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(), // amazon, flipkart, meesho, shopify
  provider: text('provider'),
  name: text('name').notNull(),
  storeId: text('store_id'),
  storeName: text('store_name'),
  externalStoreId: text('external_store_id'),
  status: text('status').notNull().default('Connected'),
  credentialsRef: text('credentials_ref'),
  errorStatus: text('error_status'),
  permissions: text('permissions'), // JSON string array
  isDemoMode: boolean('is_demo_mode').default(false),
  ordersCount: integer('orders_count').notNull().default(0),
  salesVolume: text('sales_volume').notNull().default('₹0'),
  activeListings: integer('active_listings').notNull().default(0),
  lastSync: text('last_sync').notNull().default('Just now'),
  lastSyncAt: timestamp('last_sync_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 8. Sales Records Table
export const salesRecords = pgTable('sales_records', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  day: text('day').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  ordersCount: integer('orders_count').notNull().default(0),
  platform: text('platform'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 9. Business Expenses Table
export const businessExpenses = pgTable('business_expenses', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  description: text('description'),
  date: text('date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// 10. Notifications / Alerts Table
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  notifId: text('notif_id').notNull(),
  type: text('type').notNull(),
  severity: text('severity').notNull().default('medium'),
  title: text('title').notNull(),
  description: text('description').notNull(),
  timestamp: text('timestamp').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  actionText: text('action_text'),
  targetTab: text('target_tab'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 11. Product Marketplace Listings Table
export const productMarketplaceListings = pgTable('product_marketplace_listings', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  marketplace: text('marketplace').notNull(), // amazon, flipkart, meesho, shopify
  title: text('title').notNull(),
  description: text('description'),
  category: text('category'),
  price: numeric('price', { precision: 10, scale: 2 }).notNull().default('0'),
  formattedPrice: text('formatted_price'),
  sku: text('sku').notNull(),
  identifier: text('identifier'), // ASIN, FSN, Catalog ID, Handle
  stock: integer('stock').notNull().default(0),
  images: text('images'), // JSON string array of URLs
  attributes: text('attributes'), // JSON string: marketplace specific attributes
  status: text('status').notNull().default('Draft'), // Draft, Validating, Ready, Publishing, Published, Failed
  validationErrors: text('validation_errors'), // JSON string array or details
  externalId: text('external_id'),
  lastSyncAt: timestamp('last_sync_at'),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 12. Automation Rules Table
export const automationRules = pgTable('automation_rules', {
  id: serial('id').primaryKey(),
  sellerId: integer('seller_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ruleKey: text('rule_key').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull().default('inventory'),
  requiredPermissions: text('required_permissions'),
  configOptions: text('config_options'), // JSON string
  enabled: boolean('enabled').notNull().default(false),
  requiresConsent: boolean('requires_consent').notNull().default(true),
  consentGranted: boolean('consent_granted').notNull().default(false),
  lastExecution: timestamp('last_execution'),
  lastResult: text('last_result'),
  recentErrors: text('recent_errors'), // JSON string
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  sellerProfile: one(sellerProfiles, {
    fields: [users.id],
    references: [sellerProfiles.userId],
  }),
  products: many(products),
  marketplaceListings: many(productMarketplaceListings),
  inventory: many(inventory),
  orders: many(orders),
  marketplaces: many(marketplaceConnections),
  automationRules: many(automationRules),
  salesRecords: many(salesRecords),
  businessExpenses: many(businessExpenses),
  notifications: many(notifications),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  seller: one(users, {
    fields: [products.sellerId],
    references: [users.id],
  }),
  marketplaceListings: many(productMarketplaceListings),
}));

export const productMarketplaceListingsRelations = relations(productMarketplaceListings, ({ one }) => ({
  seller: one(users, {
    fields: [productMarketplaceListings.sellerId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [productMarketplaceListings.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  seller: one(users, {
    fields: [orders.sellerId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderRefId],
    references: [orders.id],
  }),
}));
