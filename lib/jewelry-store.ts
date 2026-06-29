import { z } from "zod";
import {
  addCustomOrderMessage,
  getCustomOrderConversation,
  getEffectiveProducts,
  insertCustomOrder,
  insertOrder,
  listPersistedCustomOrders,
  listPersistedOrders,
  moveCustomOrderWorkflow,
} from "@/lib/jewelry-db";

export type Role = "admin" | "employee" | "customer" | "warehouse";

export type User = {
  id: string;
  name: string;
  role: Role;
  email: string;
  password: string;
  locationId?: string;
};

export type Category = {
  id: string;
  name: string;
  description: string;
  careNote: string;
  imageUrl?: string;
};

export type Product = {
  id: string;
  code: string;
  categoryId: string;
  name: string;
  description: string;
  purity: "18K" | "22K";
  weightGrams: number;
  ratePerGram: number;
  makingRate: number;
  wastageRate: number;
  gstRate: number;
  stock: number;
  reorderLevel: number;
  imageUrl: string;
};

export type ProductWithPricing = Product & {
  goldValue: number;
  makingCharge: number;
  wastageCharge: number;
  taxableAmount: number;
  gstAmount: number;
  totalPrice: number;
  stockStatus: "in-stock" | "low-stock" | "critical";
};

export type PriorityType = "Regular" | "Project Certainty" | "Occasion" | "Reorder";
export type ModType = "Minor Mod" | "Major Mod" | "Fusion" | "New Design";

export type Order = {
  id: string;
  createdAt: string;
  customerId: string;
  productCode: string;
  productName: string;
  categoryId: string;
  quantity: number;
  total: number;
  customerName: string;
  customerPhone: string;
  placedByRole: Role;
  placedByName: string;
  priority: PriorityType;
  status: "Pending" | "Confirmed" | "Ready for pickup" | "Cancelled" | "Rejected";
};

export type CustomOrderStatus =
  | "Enquiry received"
  | "Enquiry approved"
  | "Clarification"
  | "Advance pending"
  | "Advance paid"
  | "COM Feasibility Queue"
  | "CAD Approval Queue"
  | "Manufacturing"
  | "Cancelled"
  | "Rejected";

export type CustomOrder = {
  id: string;
  createdAt: string;
  customerId: string;
  categoryId: string;
  description: string;
  requestedWeight: number;
  budgetRange: string;
  contactName: string;
  contactPhone: string;
  occasionDate?: string;
  imageName?: string;
  imageData?: string;
  advancePaid: boolean;
  adminApprovedAt?: string;
  finalApprovedAt?: string;
  advancePaidAt?: string;
  manufacturingStartedAt?: string;
  estimateLow: number;
  estimateHigh: number;
  placedByRole: Role;
  placedByName: string;
  status: CustomOrderStatus;
  priority: PriorityType;
  modType: ModType;
  fusionProductId?: string; // Optional 2nd product for Fusion
};

export type CustomOrderMessage = {
  id: number;
  customOrderId: string;
  senderRole: Role;
  senderName: string;
  message: string;
  createdAt: string;
};

export const users: User[] = [
  {
    id: "usr-admin",
    name: "Store Admin",
    role: "admin",
    email: "admin@aurum.test",
    password: "admin123",
  },
  {
    id: "usr-employee",
    name: "Showroom Staff",
    role: "employee",
    email: "employee@aurum.test",
    password: "employee123",
    locationId: "LOC-A",
  },
  {
    id: "usr-customer",
    name: "Customer Demo",
    role: "customer",
    email: "customer@aurum.test",
    password: "customer123",
  },
  {
    id: "usr-warehouse",
    name: "Warehouse Manager",
    role: "warehouse",
    email: "warehouse@aurum.test",
    password: "warehouse123",
  },
];

export const categories: Category[] = [
  {
    id: "rings",
    name: "Rings",
    description: "Daily wear bands, solitaire styles, and ornate occasion rings.",
    careNote: "Best for customers comparing finger size, stone setting, and finish.",
    imageUrl: "/images/categories/rings.png",
  },
  {
    id: "necklaces",
    name: "Necklaces",
    description: "Statement neckwear, temple-inspired pieces, and refined chains.",
    careNote: "Review clasp type and final length before confirming the order.",
    imageUrl: "/images/categories/necklaces.png",
  },
  {
    id: "earrings",
    name: "Earrings",
    description: "Studs, drops, hoops, and bridal designs with light-to-premium weights.",
    careNote: "Check pair weight and screw-back preference with the customer.",
    imageUrl: "/images/categories/earrings.png",
  },
  {
    id: "bangles",
    name: "Bangles",
    description: "Classic bangles and detailed kadas with limited showroom stock.",
    careNote: "Measure wrist size properly if the customer is buying closed bangles.",
    imageUrl: "/images/categories/bangles.png",
  },
  {
    id: "bracelets",
    name: "Bracelets",
    description: "Flexible daily bracelets, charm pieces, and festive chain bracelets.",
    careNote: "Advise on link durability for daily wear versus occasion wear.",
    imageUrl: "/images/categories/bracelets.png",
  },
];

const imageByCategory: Record<string, string[]> = {
  rings: [
    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1589674781759-c21c37956a44?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?auto=format&fit=crop&w=900&q=80",
  ],
  necklaces: [
    "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=80",
  ],
  earrings: [
    "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1610694955371-d4a3e0ce4b52?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1620733895788-f39cc96b6ae0?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1600721391776-b5cd0e0048f9?auto=format&fit=crop&w=900&q=80",
  ],
  bangles: [
    "https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1617048931430-5eb626d81e01?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1627293509201-cd0c780043e6?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=900&q=80",
  ],
  bracelets: [
    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1619119069152-a2b331eb392a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?auto=format&fit=crop&w=900&q=80",
  ],
};

type ProductSeed = [
  Product["categoryId"],
  Product["code"],
  Product["name"],
  Product["description"],
  Product["purity"],
  Product["weightGrams"],
  Product["ratePerGram"],
  Product["makingRate"],
  Product["wastageRate"],
  Product["gstRate"],
  Product["stock"],
  Product["reorderLevel"],
];

const productSeeds: Product[] = ([
  ["rings", "RG-2201", "Solitaire Halo Ring", "A central stone setting with a fine halo border.", "22K", 5.2, 6240, 14, 4, 3, 3, 2],
  ["rings", "RG-2202", "Temple Motif Ring", "Textured traditional motif with warm antique polish.", "22K", 7.1, 6240, 16, 5, 3, 1, 2],
  ["rings", "RG-1803", "Pearl Accent Ring", "Modern open ring with a pearl accent and satin finish.", "18K", 4.4, 5120, 12, 3, 3, 6, 3],
  ["rings", "RG-2204", "Couple Band Ring", "Smooth paired band style for gifting and engagement.", "22K", 6.6, 6240, 13, 3, 3, 2, 2],
  ["rings", "RG-1805", "Floral Cluster Ring", "Compact floral cluster suitable for daily wear.", "18K", 3.8, 5120, 11, 3, 3, 8, 3],
  ["necklaces", "NL-2201", "Heritage Choker", "Layered choker with a carved centerpiece.", "22K", 28.5, 6240, 18, 8, 3, 1, 1],
  ["necklaces", "NL-2202", "Classic Chain Necklace", "Polished link chain with a secure clasp.", "22K", 19.2, 6240, 12, 4, 3, 5, 3],
  ["necklaces", "NL-1803", "Minimal Pendant Necklace", "Lightweight pendant set on a delicate chain.", "18K", 9.8, 5120, 10, 3, 3, 9, 4],
  ["necklaces", "NL-2204", "Bridal Layer Necklace", "Occasion necklace with layered drops and rich detailing.", "22K", 35.4, 6240, 20, 9, 3, 1, 1],
  ["necklaces", "NL-1805", "Gemline Necklace", "Sleek line necklace with gemstone stations.", "18K", 14.6, 5120, 13, 5, 3, 4, 2],
  ["earrings", "ER-2201", "Jhumka Drop Earrings", "Traditional jhumka silhouette with tiny bead detailing.", "22K", 8.4, 6240, 16, 5, 3, 2, 2],
  ["earrings", "ER-1802", "Diamond Look Studs", "Low-profile studs with a clean everyday finish.", "18K", 3.1, 5120, 10, 2, 3, 11, 4],
  ["earrings", "ER-2203", "Hoop Earrings", "Rounded hoop pair with a high polish surface.", "22K", 6.2, 6240, 13, 3, 3, 7, 3],
  ["earrings", "ER-1804", "Pearl Drop Earrings", "Soft pearl drop pair for formal and festive wear.", "18K", 4.7, 5120, 12, 3, 3, 3, 2],
  ["earrings", "ER-2205", "Bridal Chandbali", "Statement chandbali pair with layered detailing.", "22K", 12.6, 6240, 18, 7, 3, 1, 1],
  ["bangles", "BG-2201", "Classic Gold Bangle", "Smooth round bangle with a mirror polish.", "22K", 15.8, 6240, 12, 4, 3, 2, 2],
  ["bangles", "BG-2202", "Antique Kada", "Detailed kada with an antique temple-inspired finish.", "22K", 31.2, 6240, 19, 8, 3, 1, 1],
  ["bangles", "BG-1803", "Slim Daily Bangle", "Lightweight bangle designed for daily wear.", "18K", 9.4, 5120, 10, 2, 3, 6, 3],
  ["bangles", "BG-2204", "Stone Line Bangle", "Bangle with a fine stone line and secure side lock.", "22K", 18.9, 6240, 15, 5, 3, 2, 2],
  ["bangles", "BG-2205", "Festival Pair Bangle", "Matched pair with etched borders and a rich finish.", "22K", 27.6, 6240, 17, 7, 3, 1, 1],
  ["bracelets", "BR-1801", "Minimal Chain Bracelet", "Everyday bracelet with a slim chain profile.", "18K", 5.5, 5120, 10, 2, 3, 12, 5],
  ["bracelets", "BR-2202", "Charm Bracelet", "Polished charm bracelet with adjustable links.", "22K", 8.8, 6240, 14, 4, 3, 4, 3],
  ["bracelets", "BR-2203", "Cuff Bracelet", "Open cuff bracelet with a softly hammered texture.", "22K", 13.4, 6240, 15, 5, 3, 2, 2],
  ["bracelets", "BR-1804", "Gem Station Bracelet", "Light bracelet with gemstone stations.", "18K", 6.9, 5120, 12, 3, 3, 5, 3],
  ["bracelets", "BR-2205", "Festive Link Bracelet", "Chunkier link bracelet for occasion wear.", "22K", 11.6, 6240, 16, 5, 3, 1, 2],
 ] satisfies ProductSeed[]).map(([categoryId, code, name, description, purity, weightGrams, ratePerGram, makingRate, wastageRate, gstRate, stock, reorderLevel], index) => ({
  id: `prd-${index + 1}`,
  categoryId,
  code,
  name,
  description,
  purity,
  weightGrams,
  ratePerGram,
  makingRate,
  wastageRate,
  gstRate,
  stock,
  reorderLevel,
  imageUrl: imageByCategory[categoryId][index % 5],
}));

export const products: Product[] = productSeeds;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  role: z.enum(["admin", "employee", "customer", "warehouse"]),
});

export const orderSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1),
  customerName: z.string().min(2),
  customerPhone: z.string().min(7),
  placedByRole: z.enum(["admin", "employee", "customer", "warehouse"]),
  placedByName: z.string().min(2),
  priority: z.enum(["Regular", "Project Certainty", "Occasion", "Reorder"]),
});

export const customOrderSchema = z.object({
  categoryId: z.string().min(1),
  description: z.string().min(20),
  requestedWeight: z.number().positive(),
  budgetRange: z.string().min(1),
  contactName: z.string().min(2),
  contactPhone: z.string().min(7),
  occasionDate: z.string().optional(),
  imageName: z.string().optional(),
  imageData: z.string().optional(),
  placedByRole: z.enum(["admin", "employee", "customer", "warehouse"]),
  placedByName: z.string().min(2),
  priority: z.enum(["Regular", "Project Certainty", "Occasion", "Reorder"]),
  modType: z.enum(["Minor Mod", "Major Mod", "Fusion", "New Design"]),
  fusionProductId: z.string().optional(),
});

export const customOrderMessageSchema = z.object({
  senderRole: z.enum(["admin", "employee", "customer", "warehouse"]),
  senderName: z.string().min(2),
  message: z.string().min(2).max(1200),
});

export const customOrderWorkflowSchema = z.object({
  action: z.enum([
    "approve_enquiry", 
    "request_clarification", 
    "final_approve", 
    "mark_advance_paid", 
    "start_manufacturing",
    "send_to_com",
    "send_to_manufacturing",
    "com_approve_cad",
    "cad_customer_approve",
    "com_reject"
  ]),
  actorRole: z.enum(["admin", "employee", "customer", "warehouse"]),
});

export function priceProduct(product: Product): ProductWithPricing {
  const goldValue = product.weightGrams * product.ratePerGram;
  const makingCharge = goldValue * (product.makingRate / 100);
  const wastageCharge = goldValue * (product.wastageRate / 100);
  const taxableAmount = goldValue + makingCharge + wastageCharge;
  const gstAmount = taxableAmount * (product.gstRate / 100);
  const stockStatus =
    product.stock <= 1 ? "critical" : product.stock <= product.reorderLevel ? "low-stock" : "in-stock";

  return {
    ...product,
    goldValue: Math.round(goldValue),
    makingCharge: Math.round(makingCharge),
    wastageCharge: Math.round(wastageCharge),
    taxableAmount: Math.round(taxableAmount),
    gstAmount: Math.round(gstAmount),
    totalPrice: Math.round(taxableAmount + gstAmount),
    stockStatus,
  };
}

export function getCatalog() {
  const pricedProducts = getEffectiveProducts(products).map(priceProduct);

  return {
    categories,
    products: pricedProducts,
    stockAlerts: pricedProducts.filter((product) => product.stockStatus !== "in-stock"),
  };
}

export function authenticate(input: z.infer<typeof loginSchema>) {
  const user = users.find(
    (candidate) =>
      candidate.email.toLowerCase() === input.email.toLowerCase() &&
      candidate.password === input.password &&
      candidate.role === input.role,
  );

  if (!user) {
    return null;
  }

  const { password: _password, ...safeUser } = user;
  return safeUser;
}

export function listOrders() {
  return {
    orders: listPersistedOrders(),
    customOrders: listPersistedCustomOrders(),
  };
}

export function createOrder(input: z.infer<typeof orderSchema>) {
  const product = getEffectiveProducts(products).find((candidate) => candidate.id === input.productId);

  if (!product) {
    throw new Error("Product not found");
  }

  if (product.stock < input.quantity) {
    throw new Error("Not enough stock is available for this product");
  }

  const pricedProduct = priceProduct(product);
  return insertOrder({
    productCode: product.code,
    productName: product.name,
    categoryId: product.categoryId,
    quantity: input.quantity,
    total: pricedProduct.totalPrice * input.quantity,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    placedByRole: input.placedByRole,
    placedByName: input.placedByName,
    priority: input.priority,
  });
}

export function estimateCustomOrder(categoryId: string, requestedWeight: number, budgetRange: string) {
  const categoryProducts = products.filter((product) => product.categoryId === categoryId);
  const averageRate =
    categoryProducts.reduce((sum, product) => sum + product.ratePerGram, 0) / Math.max(1, categoryProducts.length);
  const budgetMultiplier = budgetRange === "premium" ? 1.18 : budgetRange === "luxury" ? 1.34 : 1;
  const rawEstimate = requestedWeight * averageRate * 1.22 * budgetMultiplier;

  return {
    estimateLow: Math.round(rawEstimate * 0.92),
    estimateHigh: Math.round(rawEstimate * 1.12),
  };
}

export function createCustomOrder(input: z.infer<typeof customOrderSchema>) {
  const category = categories.find((candidate) => candidate.id === input.categoryId);

  if (!category) {
    throw new Error("Category not found");
  }

  const estimate = estimateCustomOrder(input.categoryId, input.requestedWeight, input.budgetRange);

  return insertCustomOrder({
    categoryId: input.categoryId,
    description: input.description,
    requestedWeight: input.requestedWeight,
    budgetRange: input.budgetRange,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    occasionDate: input.occasionDate,
    imageName: input.imageName,
    imageData: input.imageData,
    advancePaid: false,
    placedByRole: input.placedByRole,
    placedByName: input.placedByName,
    priority: input.priority,
    modType: input.modType,
    fusionProductId: input.fusionProductId,
    ...estimate,
  });
}

export function getCustomOrderDetails(id: string) {
  return getCustomOrderConversation(id);
}

export function createCustomOrderMessage(id: string, input: z.infer<typeof customOrderMessageSchema>) {
  return addCustomOrderMessage(id, input);
}

export function updateCustomOrderWorkflow(id: string, input: z.infer<typeof customOrderWorkflowSchema>) {
  return moveCustomOrderWorkflow(id, input);
}
