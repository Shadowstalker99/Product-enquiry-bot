import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import type { CustomOrder, CustomOrderMessage, CustomOrderStatus, Order, Product, Role } from "@/lib/jewelry-store";

const dbPath = path.join(process.cwd(), "jewelry-orders.db");

let database: DatabaseSync | null = null;

type OrderRow = {
  id: string;
  created_at: string;
  customer_id: string;
  product_code: string;
  product_name: string;
  category_id: string;
  quantity: number;
  total: number;
  customer_name: string;
  customer_phone: string;
  placed_by_role: Order["placedByRole"];
  placed_by_name: string;
  priority: Order["priority"];
  status: Order["status"];
};

type CustomOrderRow = {
  id: string;
  created_at: string;
  customer_id: string;
  category_id: string;
  description: string;
  requested_weight: number;
  budget_range: string;
  contact_name: string;
  contact_phone: string;
  occasion_date: string | null;
  image_name: string | null;
  image_data: string | null;
  advance_paid: number;
  admin_approved_at: string | null;
  final_approved_at: string | null;
  advance_paid_at: string | null;
  manufacturing_started_at: string | null;
  estimate_low: number;
  estimate_high: number;
  placed_by_role: CustomOrder["placedByRole"];
  placed_by_name: string;
  priority: CustomOrder["priority"];
  mod_type: CustomOrder["modType"];
  fusion_product_id: string | null;
  status: CustomOrder["status"];
};

type CustomOrderMessageRow = {
  id: number;
  custom_order_id: string;
  sender_role: Role;
  sender_name: string;
  message: string;
  created_at: string;
};

export type BotSessionRow = {
  user_id: string;
  rso_name: string | null;
  store_location: string | null;
  customer_name: string | null;
  product_service: string | null;
  contact_info: string | null;
  budget: string | null;
  details: string | null;
  image_data: string | null;
  retry_count: number;
  created_at: string;
};

type SoldQuantityRow = {
  product_code: string;
  sold_quantity: number;
};

type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  created_at: string;
};

export function getDatabase() {
  if (!database) {
    database = new DatabaseSync(dbPath);
    database.exec("PRAGMA journal_mode = WAL");
    database.exec("PRAGMA foreign_keys = ON");
    initializeDatabase(database);
  }

  return database;
}

function initializeDatabase(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      product_code TEXT NOT NULL,
      product_name TEXT NOT NULL,
      category_id TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      total INTEGER NOT NULL CHECK (total >= 0),
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      placed_by_role TEXT NOT NULL CHECK (placed_by_role IN ('admin', 'employee', 'customer', 'warehouse')),
      placed_by_name TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Regular',
      status TEXT NOT NULL CHECK (status IN ('Pending', 'Confirmed', 'Ready for pickup', 'Cancelled', 'Rejected')),
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );

    ${customOrdersTableSql("custom_orders")}

    CREATE TABLE IF NOT EXISTS inventory_locations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('boutique', 'warehouse'))
    );

    CREATE TABLE IF NOT EXISTS bot_sessions (
      user_id TEXT PRIMARY KEY,
      rso_name TEXT,
      store_location TEXT,
      customer_name TEXT,
      product_service TEXT,
      contact_info TEXT,
      budget TEXT,
      details TEXT,
      image_data TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_inventory (
      product_code TEXT NOT NULL,
      location_id TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (product_code, location_id),
      FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
    );

    CREATE TABLE IF NOT EXISTS raw_materials (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL,
      location_id TEXT NOT NULL,
      FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
    );

    CREATE TABLE IF NOT EXISTS warehouse_tickets (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      related_id TEXT,
      item_type TEXT NOT NULL CHECK (item_type IN ('custom_request', 'standard_order')),
      priority TEXT NOT NULL DEFAULT 'Regular',
      status TEXT NOT NULL CHECK (status IN ('Pending', 'In Production', 'Resolved'))
    );

    CREATE TABLE IF NOT EXISTS action_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      action_type TEXT NOT NULL,
      description TEXT NOT NULL
    );
  `);

  migrateCustomerIds(db);
  migrateCustomOrderWorkflow(db);
  ensureCustomOrderMessagesTable(db);
  seedDemoOrder(db);
  seedEndlessAisleData(db);
  backfillMissingCustomerIds(db);
}

function customOrdersTableSql(tableName: string) {
  return `
    CREATE TABLE IF NOT EXISTS ${tableName} (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      description TEXT NOT NULL,
      requested_weight REAL NOT NULL CHECK (requested_weight > 0),
      budget_range TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      occasion_date TEXT,
      image_name TEXT,
      image_data TEXT,
      advance_paid INTEGER NOT NULL DEFAULT 0,
      admin_approved_at TEXT,
      final_approved_at TEXT,
      advance_paid_at TEXT,
      manufacturing_started_at TEXT,
      estimate_low INTEGER NOT NULL CHECK (estimate_low >= 0),
      estimate_high INTEGER NOT NULL CHECK (estimate_high >= 0),
      placed_by_role TEXT NOT NULL CHECK (placed_by_role IN ('admin', 'employee', 'customer', 'warehouse')),
      placed_by_name TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Regular',
      mod_type TEXT NOT NULL DEFAULT 'New Design',
      fusion_product_id TEXT,
      status TEXT NOT NULL CHECK (
        status IN (
          'Enquiry received',
          'Enquiry approved',
          'Clarification',
          'Advance pending',
          'Advance paid',
          'COM Feasibility Queue',
          'CAD Approval Queue',
          'Manufacturing',
          'Cancelled',
          'Rejected'
        )
      ),
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );
  `;
}

function hasColumn(db: DatabaseSync, table: string, column: string) {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;

  return rows.some((row) => row.name === column);
}

function hasTable(db: DatabaseSync, table: string) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table) as { name: string } | undefined;

  return Boolean(row);
}

function migrateCustomerIds(db: DatabaseSync) {
  if (!hasColumn(db, "orders", "customer_id")) {
    db.exec("ALTER TABLE orders ADD COLUMN customer_id TEXT");
  }

  if (!hasColumn(db, "custom_orders", "customer_id")) {
    db.exec("ALTER TABLE custom_orders ADD COLUMN customer_id TEXT");
  }

  if (!hasColumn(db, "orders", "priority")) {
    db.exec("ALTER TABLE orders ADD COLUMN priority TEXT DEFAULT 'Regular'");
  }

  if (!hasColumn(db, "warehouse_tickets", "priority")) {
    db.exec("ALTER TABLE warehouse_tickets ADD COLUMN priority TEXT DEFAULT 'Regular'");
  }
}

function migrateCustomOrderWorkflow(db: DatabaseSync) {
  const requiredColumns = [
    "advance_paid",
    "admin_approved_at",
    "final_approved_at",
    "advance_paid_at",
    "manufacturing_started_at",
    "priority",
    "mod_type",
    "fusion_product_id",
  ];
  const needsColumnMigration = requiredColumns.some((column) => !hasColumn(db, "custom_orders", column));
  const oldStatusRow = db
    .prepare(
      "SELECT COUNT(*) AS count FROM custom_orders WHERE status NOT IN ('Enquiry received', 'Enquiry approved', 'Clarification', 'Advance pending', 'Advance paid', 'COM Feasibility Queue', 'CAD Approval Queue', 'Manufacturing')",
    )
    .get() as { count: number };

  if (!needsColumnMigration && oldStatusRow.count === 0) {
    return;
  }

  const existingColumns = new Set(
    (db.prepare("PRAGMA table_info(custom_orders)").all() as Array<{ name: string }>).map((row) => row.name),
  );

  const valueFor = (column: string, fallback: string) => (existingColumns.has(column) ? column : fallback);

  db.exec("ALTER TABLE custom_orders RENAME TO custom_orders_legacy");
  db.exec(customOrdersTableSql("custom_orders"));
  db.exec(`
    INSERT INTO custom_orders (
      id,
      created_at,
      customer_id,
      category_id,
      description,
      requested_weight,
      budget_range,
      contact_name,
      contact_phone,
      occasion_date,
      image_name,
      image_data,
      advance_paid,
      admin_approved_at,
      final_approved_at,
      advance_paid_at,
      manufacturing_started_at,
      estimate_low,
      estimate_high,
      placed_by_role,
      placed_by_name,
      priority,
      mod_type,
      fusion_product_id,
      status
    )
    SELECT
      id,
      created_at,
      customer_id,
      category_id,
      description,
      requested_weight,
      budget_range,
      contact_name,
      contact_phone,
      occasion_date,
      image_name,
      image_data,
      ${valueFor("advance_paid", "0")} AS advance_paid,
      ${valueFor("admin_approved_at", "NULL")} AS admin_approved_at,
      ${valueFor("final_approved_at", "NULL")} AS final_approved_at,
      ${valueFor("advance_paid_at", "NULL")} AS advance_paid_at,
      ${valueFor("manufacturing_started_at", "NULL")} AS manufacturing_started_at,
      estimate_low,
      estimate_high,
      placed_by_role,
      placed_by_name,
      ${valueFor("priority", "'Regular'")} AS priority,
      ${valueFor("mod_type", "'New Design'")} AS mod_type,
      ${valueFor("fusion_product_id", "NULL")} AS fusion_product_id,
      CASE
        WHEN status IN ('Enquiry received', 'Enquiry approved', 'Clarification', 'Advance pending', 'Advance paid', 'COM Feasibility Queue', 'CAD Approval Queue', 'Manufacturing') THEN status
        WHEN status IN ('Design review', 'PENDING_ENQUIRY') THEN 'Enquiry received'
        WHEN status IN ('Estimate shared', 'CLARIFICATION') THEN 'Clarification'
        WHEN status IN ('Approved', 'FINAL_APPROVAL') THEN 'Advance pending'
        WHEN status = 'MANUFACTURING' THEN 'Manufacturing'
        ELSE 'Enquiry received'
      END AS status
    FROM custom_orders_legacy
  `);
  db.exec("DROP TABLE custom_orders_legacy");
}

function createCustomOrderMessagesTable(db: DatabaseSync, tableName = "custom_order_messages") {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${tableName} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      custom_order_id TEXT NOT NULL,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('admin', 'employee', 'customer', 'warehouse')),
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (custom_order_id) REFERENCES custom_orders(id) ON DELETE CASCADE
    );
  `);
}

function ensureCustomOrderMessagesTable(db: DatabaseSync) {
  if (!hasTable(db, "custom_order_messages")) {
    createCustomOrderMessagesTable(db);
    return;
  }

  const foreignKeys = db.prepare("PRAGMA foreign_key_list(custom_order_messages)").all() as Array<{ table: string }>;
  const referencesCurrentCustomOrders = foreignKeys.some((foreignKey) => foreignKey.table === "custom_orders");

  if (referencesCurrentCustomOrders) {
    return;
  }

  db.exec("ALTER TABLE custom_order_messages RENAME TO custom_order_messages_legacy");
  createCustomOrderMessagesTable(db);
  db.exec(`
    INSERT INTO custom_order_messages (id, custom_order_id, sender_role, sender_name, message, created_at)
    SELECT id, custom_order_id, sender_role, sender_name, message, created_at
    FROM custom_order_messages_legacy
    WHERE custom_order_id IN (SELECT id FROM custom_orders)
  `);
  db.exec("DROP TABLE custom_order_messages_legacy");
}

function seedDemoOrder(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) AS count FROM orders").get() as { count: number };

  if (row.count > 0) {
    return;
  }

  const customer = findOrCreateCustomer("Priya Sharma", "9876543210");

  db.prepare(`
    INSERT INTO orders (
      id,
      created_at,
      customer_id,
      product_code,
      product_name,
      category_id,
      quantity,
      total,
      customer_name,
      customer_phone,
      placed_by_role,
      placed_by_name,
      status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "ORD-1001",
    new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    customer.id,
    "NL-2204",
    "Bridal Layer Necklace",
    "necklaces",
    1,
    292529,
    "Priya Sharma",
    "9876543210",
    "employee",
    "Showroom Staff",
    "Confirmed",
  );
}

function seedEndlessAisleData(db: DatabaseSync) {
  const row = db.prepare("SELECT COUNT(*) AS count FROM inventory_locations").get() as { count: number };
  if (row.count > 0) return;

  const locations = [
    { id: "LOC-A", name: "Boutique A (RSO Local)", type: "boutique" },
    { id: "LOC-B", name: "Boutique B", type: "boutique" },
    { id: "LOC-C", name: "Boutique C", type: "boutique" },
    { id: "LOC-W", name: "Central Warehouse", type: "warehouse" },
  ];

  for (const loc of locations) {
    db.prepare("INSERT INTO inventory_locations (id, name, type) VALUES (?, ?, ?)").run(loc.id, loc.name, loc.type);
  }

  db.prepare("INSERT INTO raw_materials (id, name, quantity, unit, location_id) VALUES (?, ?, ?, ?, ?)").run("RAW-GOLD", "24k Gold", 5000, "g", "LOC-W");
  db.prepare("INSERT INTO raw_materials (id, name, quantity, unit, location_id) VALUES (?, ?, ?, ?, ?)").run("RAW-DIA", "Diamonds", 100, "ct", "LOC-W");

  const products = [
    "RG-2201",
    "BG-2201",
    "BR-2202",
  ];

  for (const code of products) {
    for (const loc of locations) {
      const quantity = Math.floor(Math.random() * 3);
      db.prepare("INSERT INTO product_inventory (product_code, location_id, quantity) VALUES (?, ?, ?)").run(code, loc.id, quantity);
    }
  }
}

function backfillMissingCustomerIds(db: DatabaseSync) {
  const ordersWithoutCustomer = db
    .prepare("SELECT id, customer_name, customer_phone FROM orders WHERE customer_id IS NULL OR customer_id = ''")
    .all() as Array<{ id: string; customer_name: string; customer_phone: string }>;

  for (const order of ordersWithoutCustomer) {
    const customer = findOrCreateCustomer(order.customer_name, order.customer_phone);
    db.prepare("UPDATE orders SET customer_id = ? WHERE id = ?").run(customer.id, order.id);
  }

  const customOrdersWithoutCustomer = db
    .prepare("SELECT id, contact_name, contact_phone FROM custom_orders WHERE customer_id IS NULL OR customer_id = ''")
    .all() as Array<{ id: string; contact_name: string; contact_phone: string }>;

  for (const customOrder of customOrdersWithoutCustomer) {
    const customer = findOrCreateCustomer(customOrder.contact_name, customOrder.contact_phone);
    db.prepare("UPDATE custom_orders SET customer_id = ? WHERE id = ?").run(customer.id, customOrder.id);
  }
}

function orderFromRow(row: OrderRow): Order {
  return {
    id: row.id,
    createdAt: row.created_at,
    customerId: row.customer_id,
    productCode: row.product_code,
    productName: row.product_name,
    categoryId: row.category_id,
    quantity: row.quantity,
    total: row.total,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    placedByRole: row.placed_by_role,
    placedByName: row.placed_by_name,
    priority: row.priority,
    status: row.status,
  };
}

function customOrderFromRow(row: CustomOrderRow): CustomOrder {
  return {
    id: row.id,
    createdAt: row.created_at,
    customerId: row.customer_id,
    categoryId: row.category_id,
    description: row.description,
    requestedWeight: row.requested_weight,
    budgetRange: row.budget_range,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    occasionDate: row.occasion_date ?? undefined,
    imageName: row.image_name ?? undefined,
    imageData: row.image_data ?? undefined,
    advancePaid: Boolean(row.advance_paid),
    adminApprovedAt: row.admin_approved_at ?? undefined,
    finalApprovedAt: row.final_approved_at ?? undefined,
    advancePaidAt: row.advance_paid_at ?? undefined,
    manufacturingStartedAt: row.manufacturing_started_at ?? undefined,
    estimateLow: row.estimate_low,
    estimateHigh: row.estimate_high,
    placedByRole: row.placed_by_role,
    placedByName: row.placed_by_name,
    priority: row.priority,
    modType: row.mod_type,
    fusionProductId: row.fusion_product_id ?? undefined,
    status: row.status,
  };
}

function customOrderMessageFromRow(row: CustomOrderMessageRow): CustomOrderMessage {
  return {
    id: row.id,
    customOrderId: row.custom_order_id,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    message: row.message,
    createdAt: row.created_at,
  };
}

function nextId(prefix: "ORD" | "CUS" | "CUST" | "TKT", base: number, table: "orders" | "custom_orders" | "customers" | "warehouse_tickets") {
  const row = getDatabase()
    .prepare(`SELECT id FROM ${table} WHERE id LIKE ? ORDER BY id DESC LIMIT 1`)
    .get(`${prefix}-%`) as { id: string } | undefined;
  const lastNumber = row?.id ? Number(row.id.replace(`${prefix}-`, "")) : base;
  const nextNumber = Number.isFinite(lastNumber) ? lastNumber + 1 : base + 1;

  return `${prefix}-${nextNumber}`;
}

export function findOrCreateCustomer(name: string, phone: string) {
  const cleanPhone = phone.trim();
  const cleanName = name.trim();
  const existingCustomer = getDatabase()
    .prepare("SELECT * FROM customers WHERE phone = ?")
    .get(cleanPhone) as CustomerRow | undefined;

  if (existingCustomer) {
    if (existingCustomer.name !== cleanName) {
      getDatabase().prepare("UPDATE customers SET name = ? WHERE id = ?").run(cleanName, existingCustomer.id);
    }

    return { ...existingCustomer, name: cleanName };
  }

  const customer = {
    id: nextId("CUST", 1000, "customers"),
    name: cleanName,
    phone: cleanPhone,
    createdAt: new Date().toISOString(),
  };

  getDatabase()
    .prepare("INSERT INTO customers (id, name, phone, created_at) VALUES (?, ?, ?, ?)")
    .run(customer.id, customer.name, customer.phone, customer.createdAt);

  return customer;
}

export function getSoldQuantitiesByProductCode() {
  const rows = getDatabase()
    .prepare("SELECT product_code, SUM(quantity) AS sold_quantity FROM orders GROUP BY product_code")
    .all() as SoldQuantityRow[];

  return new Map(rows.map((row) => [row.product_code, row.sold_quantity]));
}

export function getEffectiveProducts(products: Product[]) {
  const soldByCode = getSoldQuantitiesByProductCode();

  return products.map((product) => ({
    ...product,
    stock: Math.max(0, product.stock - (soldByCode.get(product.code) ?? 0)),
  }));
}

export function listPersistedOrders() {
  const rows = getDatabase()
    .prepare("SELECT * FROM orders ORDER BY created_at DESC")
    .all() as OrderRow[];

  return rows.map(orderFromRow);
}

export function listPersistedCustomOrders() {
  const rows = getDatabase()
    .prepare("SELECT * FROM custom_orders ORDER BY created_at DESC")
    .all() as CustomOrderRow[];

  return rows.map(customOrderFromRow);
}

export function getCustomOrderById(id: string) {
  const row = getDatabase()
    .prepare("SELECT * FROM custom_orders WHERE id = ?")
    .get(id) as CustomOrderRow | undefined;

  return row ? customOrderFromRow(row) : null;
}

export function listCustomOrderMessages(customOrderId: string) {
  const rows = getDatabase()
    .prepare("SELECT * FROM custom_order_messages WHERE custom_order_id = ? ORDER BY created_at ASC, id ASC")
    .all(customOrderId) as CustomOrderMessageRow[];

  return rows.map(customOrderMessageFromRow);
}

export function getCustomOrderConversation(id: string) {
  const customOrder = getCustomOrderById(id);

  if (!customOrder) {
    throw new Error("Custom order enquiry not found");
  }

  return {
    customOrder,
    messages: listCustomOrderMessages(id),
  };
}

function assertCustomOrderCanMessage(customOrder: CustomOrder) {
  if (customOrder.status === "Enquiry received") {
    throw new Error("Admin approval is required before two-way communication starts");
  }

  if (customOrder.status === "Manufacturing") {
    throw new Error("This enquiry is already in manufacturing");
  }
}

export function addCustomOrderMessage(
  customOrderId: string,
  input: { senderRole: Role; senderName: string; message: string },
) {
  const db = getDatabase();
  const customOrder = getCustomOrderById(customOrderId);

  if (!customOrder) {
    throw new Error("Custom order enquiry not found");
  }

  assertCustomOrderCanMessage(customOrder);

  const createdAt = new Date().toISOString();
  const result = db
    .prepare(
      "INSERT INTO custom_order_messages (custom_order_id, sender_role, sender_name, message, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(customOrderId, input.senderRole, input.senderName, input.message.trim(), createdAt);

  if (customOrder.status === "Enquiry approved") {
    db.prepare("UPDATE custom_orders SET status = ? WHERE id = ?").run("Clarification", customOrderId);
  }

  return {
    id: Number(result.lastInsertRowid),
    customOrderId,
    senderRole: input.senderRole,
    senderName: input.senderName,
    message: input.message.trim(),
    createdAt,
  } satisfies CustomOrderMessage;
}

export function moveCustomOrderWorkflow(
  customOrderId: string,
  input: {
    action: "approve_enquiry" | "request_clarification" | "final_approve" | "mark_advance_paid" | "start_manufacturing" | "send_to_com" | "send_to_manufacturing" | "com_approve_cad" | "cad_customer_approve" | "com_reject";
    actorRole: Role;
  },
) {
  const db = getDatabase();
  const customOrder = getCustomOrderById(customOrderId);

  if (!customOrder) {
    throw new Error("Custom order enquiry not found");
  }

  if (input.action !== "mark_advance_paid" && input.action !== "send_to_com" && input.action !== "send_to_manufacturing" && input.action !== "cad_customer_approve" && input.actorRole !== "admin") {
    if (input.actorRole !== "employee") {
      throw new Error("Only an admin or employee can move this enquiry workflow");
    }
  }

  if (input.action === "mark_advance_paid" && input.actorRole !== "customer" && input.actorRole !== "admin") {
    throw new Error("Only the customer or admin can mark advance payment");
  }

  const now = new Date().toISOString();
  let nextStatus: CustomOrderStatus;
  let sql = "UPDATE custom_orders SET status = ? WHERE id = ?";
  let params: Array<string | number> = [];

  switch (input.action) {
    case "approve_enquiry":
      if (customOrder.status !== "Enquiry received") {
        throw new Error("Only newly received enquiries can be approved for discussion");
      }
      nextStatus = "Enquiry approved";
      sql = "UPDATE custom_orders SET status = ?, admin_approved_at = ? WHERE id = ?";
      params = [nextStatus, now, customOrderId];
      break;

    case "request_clarification":
      if (!["Enquiry approved", "Clarification"].includes(customOrder.status)) {
        throw new Error("Clarification can be requested only after enquiry approval");
      }
      nextStatus = "Clarification";
      params = [nextStatus, customOrderId];
      break;

    case "final_approve":
      if (!["Enquiry approved", "Clarification"].includes(customOrder.status)) {
        throw new Error("Final approval can happen only after enquiry discussion starts");
      }
      nextStatus = "Advance pending";
      sql = "UPDATE custom_orders SET status = ?, final_approved_at = ? WHERE id = ?";
      params = [nextStatus, now, customOrderId];
      break;

    case "mark_advance_paid":
      if (customOrder.status !== "Advance pending") {
        throw new Error("Advance can be paid only after final approval");
      }
      nextStatus = "Advance paid";
      sql = "UPDATE custom_orders SET status = ?, advance_paid = 1, advance_paid_at = ? WHERE id = ?";
      params = [nextStatus, now, customOrderId];
      break;

    case "start_manufacturing":
    case "send_to_manufacturing":
    case "cad_customer_approve":
      nextStatus = "Manufacturing";
      sql = "UPDATE custom_orders SET status = ?, manufacturing_started_at = ? WHERE id = ?";
      params = [nextStatus, now, customOrderId];
      break;

    case "send_to_com":
      nextStatus = "COM Feasibility Queue";
      params = [nextStatus, customOrderId];
      break;

    case "com_approve_cad":
      nextStatus = "CAD Approval Queue";
      params = [nextStatus, customOrderId];
      break;
      
    case "com_reject":
      nextStatus = "Rejected";
      params = [nextStatus, customOrderId];
      break;
  }

  db.prepare(sql).run(...params);

  return getCustomOrderById(customOrderId);
}

export function insertOrder(order: Omit<Order, "id" | "createdAt" | "customerId" | "status">) {
  const customer = findOrCreateCustomer(order.customerName, order.customerPhone);
  const savedOrder: Order = {
    ...order,
    customerId: customer.id,
    id: nextId("ORD", 1000, "orders"),
    createdAt: new Date().toISOString(),
    status: "Pending",
  };

  getDatabase()
    .prepare(`
      INSERT INTO orders (
        id,
        created_at,
        customer_id,
        product_code,
        product_name,
        category_id,
        quantity,
        total,
        customer_name,
        customer_phone,
        placed_by_role,
        placed_by_name,
        priority,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      savedOrder.id,
      savedOrder.createdAt,
      savedOrder.customerId,
      savedOrder.productCode,
      savedOrder.productName,
      savedOrder.categoryId,
      savedOrder.quantity,
      savedOrder.total,
      savedOrder.customerName,
      savedOrder.customerPhone,
      savedOrder.placedByRole,
      savedOrder.placedByName,
      savedOrder.priority,
      savedOrder.status,
    );

  // Deduct from physical location inventory
  const locationId = savedOrder.placedByRole === "employee" ? "LOC-A" : "LOC-W";
  getDatabase().prepare(`
    UPDATE product_inventory 
    SET quantity = MAX(0, quantity - ?) 
    WHERE product_code = ? AND location_id = ?
  `).run(savedOrder.quantity, savedOrder.productCode, locationId);

  return savedOrder;
}

export function insertCustomOrder(customOrder: Omit<CustomOrder, "id" | "createdAt" | "customerId" | "status">) {
  const customer = findOrCreateCustomer(customOrder.contactName, customOrder.contactPhone);
  const savedCustomOrder: CustomOrder = {
    ...customOrder,
    customerId: customer.id,
    id: nextId("CUS", 2000, "custom_orders"),
    createdAt: new Date().toISOString(),
    status: "Enquiry received",
  };

  getDatabase()
    .prepare(`
      INSERT INTO custom_orders (
        id,
        created_at,
        customer_id,
        category_id,
        description,
        requested_weight,
        budget_range,
        contact_name,
        contact_phone,
        occasion_date,
        image_name,
        image_data,
        advance_paid,
        admin_approved_at,
        final_approved_at,
        advance_paid_at,
        manufacturing_started_at,
        estimate_low,
        estimate_high,
        placed_by_role,
        placed_by_name,
        priority,
        mod_type,
        fusion_product_id,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      savedCustomOrder.id,
      savedCustomOrder.createdAt,
      savedCustomOrder.customerId,
      savedCustomOrder.categoryId,
      savedCustomOrder.description,
      savedCustomOrder.requestedWeight,
      savedCustomOrder.budgetRange,
      savedCustomOrder.contactName,
      savedCustomOrder.contactPhone,
      savedCustomOrder.occasionDate ?? null,
      savedCustomOrder.imageName ?? null,
      savedCustomOrder.imageData ?? null,
      savedCustomOrder.advancePaid ? 1 : 0,
      savedCustomOrder.adminApprovedAt ?? null,
      savedCustomOrder.finalApprovedAt ?? null,
      savedCustomOrder.advancePaidAt ?? null,
      savedCustomOrder.manufacturingStartedAt ?? null,
      savedCustomOrder.estimateLow,
      savedCustomOrder.estimateHigh,
      savedCustomOrder.placedByRole,
      savedCustomOrder.placedByName,
      savedCustomOrder.priority,
      savedCustomOrder.modType,
      savedCustomOrder.fusionProductId ?? null,
      savedCustomOrder.status,
    );

  return savedCustomOrder;
}

export function getLocations() {
  return getDatabase().prepare("SELECT * FROM inventory_locations").all() as Array<{ id: string, name: string, type: string }>;
}

export function getRawMaterials() {
  return getDatabase().prepare("SELECT * FROM raw_materials").all() as Array<{ id: string, name: string, quantity: number, unit: string, location_id: string }>;
}

export function getNetworkInventory(productCode: string) {
  return getDatabase().prepare(`
    SELECT l.id as location_id, l.name as location_name, pi.quantity 
    FROM product_inventory pi
    JOIN inventory_locations l ON pi.location_id = l.id
    WHERE pi.product_code = ?
  `).all(productCode) as Array<{ location_id: string, location_name: string, quantity: number }>;
}

export function logAction(actionType: string, description: string) {
  const now = new Date().toISOString();
  getDatabase().prepare("INSERT INTO action_ledger (created_at, action_type, description) VALUES (?, ?, ?)").run(now, actionType, description);
}

export function authorizeIBT(productCode: string, sourceLocationId: string, targetLocationId: string, quantity: number = 1) {
  const db = getDatabase();
  const source = db.prepare("SELECT quantity FROM product_inventory WHERE product_code = ? AND location_id = ?").get(productCode, sourceLocationId) as { quantity: number } | undefined;
  
  if (!source || source.quantity < quantity) {
    throw new Error("Insufficient stock for IBT");
  }

  db.prepare("UPDATE product_inventory SET quantity = quantity - ? WHERE product_code = ? AND location_id = ?").run(quantity, productCode, sourceLocationId);
  
  const target = db.prepare("SELECT quantity FROM product_inventory WHERE product_code = ? AND location_id = ?").get(productCode, targetLocationId);
  if (target) {
    db.prepare("UPDATE product_inventory SET quantity = quantity + ? WHERE product_code = ? AND location_id = ?").run(quantity, productCode, targetLocationId);
  } else {
    db.prepare("INSERT INTO product_inventory (product_code, location_id, quantity) VALUES (?, ?, ?)").run(productCode, targetLocationId, quantity);
  }

  logAction("IBT_AUTHORIZED", `Transferred ${quantity} unit(s) of ${productCode} from ${sourceLocationId} to ${targetLocationId}`);
}

export function createWarehouseTicket(relatedId: string, itemType: string, priority: string = "Regular") {
  const id = nextId("TKT", 1000, "warehouse_tickets");
  const now = new Date().toISOString();
  getDatabase().prepare("INSERT INTO warehouse_tickets (id, created_at, related_id, item_type, priority, status) VALUES (?, ?, ?, ?, ?, ?)").run(id, now, relatedId, itemType, priority, "Pending");
  logAction("TICKET_CREATED", `Warehouse sourcing ticket ${id} created for ${itemType} ${relatedId}`);
  return id;
}

export function resolveWarehouseTicket(ticketId: string) {
  const db = getDatabase();
  const ticket = db.prepare("SELECT * FROM warehouse_tickets WHERE id = ?").get(ticketId) as { status: string, item_type: string, related_id: string } | undefined;
  if (!ticket || ticket.status !== 'Pending') {
    throw new Error("Ticket not found or already resolved/in production");
  }

  let goldToSubtract = 15;
  if (ticket.item_type === "custom_request") {
    const customOrder = db.prepare("SELECT requested_weight FROM custom_orders WHERE id = ?").get(ticket.related_id) as { requested_weight: number } | undefined;
    if (customOrder) goldToSubtract = customOrder.requested_weight;
  } else if (ticket.item_type === "standard_order") {
    const order = db.prepare("SELECT quantity FROM orders WHERE id = ?").get(ticket.related_id) as { quantity: number } | undefined;
    if (order) goldToSubtract = 10 * order.quantity;
  }

  db.prepare("UPDATE raw_materials SET quantity = quantity - ? WHERE id = 'RAW-GOLD'").run(goldToSubtract);
  db.prepare("UPDATE raw_materials SET quantity = quantity - 0.5 WHERE id = 'RAW-DIA'").run();

  db.prepare("UPDATE warehouse_tickets SET status = 'Resolved' WHERE id = ?").run(ticketId);
  logAction("TICKET_RESOLVED", `Ticket ${ticketId} resolved: ${goldToSubtract}g Gold sourced.`);

  if (ticket.item_type === "custom_request") {
    const now = new Date().toISOString();
    db.prepare("UPDATE custom_orders SET status = 'Manufacturing', manufacturing_started_at = ? WHERE id = ?").run(now, ticket.related_id);
    logAction("WORKFLOW_UPDATED", `Custom order ${ticket.related_id} status updated to Manufacturing via Warehouse Ticket ${ticketId}`);
  } else if (ticket.item_type === "standard_order") {
    db.prepare("UPDATE orders SET status = 'Ready for pickup' WHERE id = ?").run(ticket.related_id);
    logAction("WORKFLOW_UPDATED", `Standard order ${ticket.related_id} status updated to Ready for pickup via Warehouse Ticket ${ticketId}`);
  }
}

export function restockRawMaterial(materialId: string, quantity: number) {
  const db = getDatabase();
  const material = db.prepare("SELECT * FROM raw_materials WHERE id = ?").get(materialId) as { name: string } | undefined;
  if (!material) throw new Error("Material not found");

  db.prepare("UPDATE raw_materials SET quantity = quantity + ? WHERE id = ?").run(quantity, materialId);
  logAction("RESTOCK_MATERIAL", `Restocked ${quantity} units of ${material.name}`);
}

export function listWarehouseTickets() {
  return getDatabase().prepare("SELECT * FROM warehouse_tickets ORDER BY created_at DESC").all() as Array<{ id: string, created_at: string, related_id: string, item_type: string, priority: string, status: string }>;
}

export function getAnalytics() {
  const db = getDatabase();
  
  const ordersRev = (db.prepare("SELECT SUM(total) as val FROM orders").get() as any)?.val || 0;
  const customOrdersRev = (db.prepare("SELECT SUM(estimate_low) as val FROM custom_orders WHERE status NOT IN ('Rejected', 'Cancelled')").get() as any)?.val || 0;
  const totalRevenue = ordersRev + customOrdersRev;

  const customOrderStatusCounts = db.prepare("SELECT status, COUNT(*) as count FROM custom_orders GROUP BY status").all();
  const customOrderPriorityCounts = db.prepare("SELECT priority, COUNT(*) as count FROM custom_orders GROUP BY priority").all();

  const fastestMovingCategories = db.prepare("SELECT category_id, COUNT(*) as count FROM orders GROUP BY category_id ORDER BY count DESC").all();

  const warehouseTickets = db.prepare("SELECT status, COUNT(*) as count FROM warehouse_tickets GROUP BY status").all() as any[];
  const activeTicketsCount = warehouseTickets.find((t: any) => t.status === "Pending")?.count || 0;
  const resolvedTicketsCount = warehouseTickets.find((t: any) => t.status === "Resolved")?.count || 0;

  return {
    revenue: {
      totalRevenue,
      standardOrdersRevenue: ordersRev,
      customOrdersRevenue: customOrdersRev,
    },
    comEfficiency: {
      statusCounts: customOrderStatusCounts,
      priorityCounts: customOrderPriorityCounts,
    },
    inventoryHealth: {
      fastestMovingCategories,
    },
    warehouseVelocity: {
      activeTickets: activeTicketsCount,
      resolvedTickets: resolvedTicketsCount,
    }
  };
}

export function listActionLedger() {
  return getDatabase().prepare("SELECT * FROM action_ledger ORDER BY id DESC LIMIT 50").all() as Array<{ id: number, created_at: string, action_type: string, description: string }>;
}



export function getBotSession(userId: string): BotSessionRow | undefined {
  const db = getDatabase();
  return db.prepare("SELECT * FROM bot_sessions WHERE user_id = ?").get(userId) as BotSessionRow | undefined;
}

export function updateBotSession(userId: string, updates: Partial<BotSessionRow>): void {
  const db = getDatabase();
  const session = getBotSession(userId);
  if (!session) {
    db.prepare(`
      INSERT INTO bot_sessions (user_id, rso_name, store_location, customer_name, product_service, contact_info, budget, details, image_data, retry_count, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      updates.rso_name || null,
      updates.store_location || null,
      updates.customer_name || null,
      updates.product_service || null,
      updates.contact_info || null,
      updates.budget || null,
      updates.details || null,
      updates.image_data || null,
      updates.retry_count || 0,
      new Date().toISOString()
    );
  } else {
    const keys = Object.keys(updates);
    if (keys.length === 0) return;
    
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const values = keys.map(k => (updates as any)[k]);
    
    db.prepare(`UPDATE bot_sessions SET ${setClause} WHERE user_id = ?`).run(...values, userId);
  }
}

export function clearBotSession(userId: string): void {
  const db = getDatabase();
  db.prepare("DELETE FROM bot_sessions WHERE user_id = ?").run(userId);
}
