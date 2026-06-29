"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import clsx from "clsx";

type Role = "admin" | "employee" | "customer" | "warehouse";

type User = {
  id: string;
  name: string;
  role: Role;
  email: string;
  locationId?: string;
};

type Category = {
  id: string;
  name: string;
  description: string;
  careNote: string;
  imageUrl?: string;
};

type Product = {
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
  goldValue: number;
  makingCharge: number;
  wastageCharge: number;
  taxableAmount: number;
  gstAmount: number;
  totalPrice: number;
  stockStatus: "in-stock" | "low-stock" | "critical";
};

type Order = {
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
  priority: "Regular" | "Project Certainty" | "Occasion" | "Reorder";
  status: "Pending" | "Confirmed" | "Ready for pickup";
};

type CustomOrder = {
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
  priority: "Regular" | "Project Certainty" | "Occasion" | "Reorder";
  modType: "Minor Mod" | "Major Mod" | "Fusion" | "New Design";
  fusionProductId?: string;
  status:
    | "Enquiry received"
    | "Enquiry approved"
    | "Clarification"
    | "Advance pending"
    | "Advance paid"
    | "COM Feasibility Queue"
    | "CAD Approval Queue"
    | "Manufacturing";
};

type CustomOrderMessage = {
  id: number;
  customOrderId: string;
  senderRole: Role;
  senderName: string;
  message: string;
  createdAt: string;
};

type CatalogResponse = {
  categories: Category[];
  products: Product[];
  stockAlerts: Product[];
};

type Screen = "login" | "hub" | "categories" | "products" | "custom" | "employee" | "admin" | "customer" | "warehouse";

type CustomForm = {
  categoryId: string;
  description: string;
  requestedWeight: number;
  budgetRange: string;
  contactName: string;
  contactPhone: string;
  occasionDate: string;
  imageName: string;
  imageData: string;
  priority: "Regular" | "Project Certainty" | "Occasion" | "Reorder";
  modType: "Minor Mod" | "Major Mod" | "Fusion" | "New Design";
  fusionProductId?: string;
};

const loginPresets: Record<Role, { email: string; password: string; label: string }> = {
  admin: { email: "admin@aurum.test", password: "admin123", label: "Admin" },
  employee: { email: "employee@aurum.test", password: "employee123", label: "Employee" },
  customer: { email: "customer@aurum.test", password: "customer123", label: "Customer" },
  warehouse: { email: "warehouse@aurum.test", password: "warehouse123", label: "Warehouse" },
};

const budgetLabels: Record<string, string> = {
  standard: "Standard finish",
  premium: "Premium detailing",
  luxury: "Luxury finish",
};

function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function stockLabel(product: Product) {
  if (product.stockStatus === "critical") {
    return "Critical stock";
  }

  if (product.stockStatus === "low-stock") {
    return "Low stock";
  }

  return "In stock";
}

export function JewelryShowroomApp() {
  const [screen, setScreen] = useState<Screen>("login");
  const [user, setUser] = useState<User | null>(null);
  const [loginRole, setLoginRole] = useState<Role>("customer");
  const [email, setEmail] = useState(loginPresets.customer.email);
  const [password, setPassword] = useState(loginPresets.customer.password);
  const [loginError, setLoginError] = useState("");
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("rings");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderForm, setOrderForm] = useState({ quantity: 1, customerName: "", customerPhone: "" });
  const [customForm, setCustomForm] = useState<CustomForm>({
    categoryId: "rings",
    description: "",
    requestedWeight: 8,
    budgetRange: "standard",
    contactName: "",
    contactPhone: "",
    occasionDate: "",
    imageName: "",
    imageData: "",
    priority: "Regular",
    modType: "New Design",
  });

  async function loadCatalog() {
    const response = await fetch("/api/catalog", { cache: "no-store" });
    const data = (await response.json()) as CatalogResponse;
    setCatalog(data);

    if (!selectedProductId && data.products.length > 0) {
      const firstInCategory = data.products.find((product) => product.categoryId === selectedCategoryId);
      setSelectedProductId(firstInCategory?.id ?? data.products[0].id);
    }
  }

  async function loadOrders() {
    const response = await fetch("/api/orders", { cache: "no-store" });
    const data = (await response.json()) as { orders: Order[]; customOrders: CustomOrder[] };
    setOrders(data.orders);
    setCustomOrders(data.customOrders);
  }

  useEffect(() => {
    loadCatalog().catch(() => setStatusMessage("Catalog could not be loaded."));
  }, []);

  useEffect(() => {
    if (user?.role === "admin" || user?.role === "customer") {
      loadOrders().catch(() => setStatusMessage("Orders could not be loaded."));
    }
  }, [user]);

  const categories = catalog?.categories ?? [];
  const products = catalog?.products ?? [];
  const stockAlerts = catalog?.stockAlerts ?? [];
  const selectedCategory = categories.find((category) => category.id === selectedCategoryId) ?? categories[0];
  const selectedProducts = products.filter((product) => product.categoryId === selectedCategoryId);
  const selectedProduct = products.find((product) => product.id === selectedProductId) ?? selectedProducts[0];

  const customEstimate = useMemo(() => {
    const categoryProducts = products.filter((product) => product.categoryId === customForm.categoryId);
    const averageRate =
      categoryProducts.reduce((sum, product) => sum + product.ratePerGram, 0) / Math.max(1, categoryProducts.length);
    const budgetMultiplier =
      customForm.budgetRange === "premium" ? 1.18 : customForm.budgetRange === "luxury" ? 1.34 : 1;
    const rawEstimate = Number(customForm.requestedWeight || 0) * averageRate * 1.22 * budgetMultiplier;

    return {
      low: Math.round(rawEstimate * 0.92),
      high: Math.round(rawEstimate * 1.12),
    };
  }, [customForm.budgetRange, customForm.categoryId, customForm.requestedWeight, products]);

  function applyLoginPreset(role: Role) {
    setLoginRole(role);
    setEmail(loginPresets[role].email);
    setPassword(loginPresets[role].password);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role: loginRole }),
      });
      const data = (await response.json()) as { user?: User; error?: string };

      if (!response.ok || !data.user) {
        throw new Error(data.error ?? "Login failed.");
      }

      setUser(data.user);
      setOrderForm((current) => ({
        ...current,
        customerName: data.user?.role === "customer" ? data.user.name : current.customerName,
      }));
      setCustomForm((current) => ({
        ...current,
        contactName: data.user?.role === "customer" ? data.user.name : current.contactName,
      }));
      setScreen("hub");
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !selectedProduct) {
      return;
    }

    setIsSubmitting(true);
    setStatusMessage("");

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          quantity: Number(orderForm.quantity),
          customerName: orderForm.customerName,
          customerPhone: orderForm.customerPhone,
          placedByRole: user.role,
          placedByName: user.name,
        }),
      });
      const data = (await response.json()) as { order?: Order; error?: string };

      if (!response.ok || !data.order) {
        throw new Error(data.error ?? "Unable to place order.");
      }

      setStatusMessage(`${data.order.id} placed for ${data.order.productName}. Customer ID: ${data.order.customerId}.`);
      await loadCatalog();
      if (user.role === "admin") {
        await loadOrders();
      }
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Unable to place order.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCustomOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) {
      return;
    }

    setIsSubmitting(true);
    setStatusMessage("");

    try {
      const response = await fetch("/api/custom-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...customForm,
          requestedWeight: Number(customForm.requestedWeight),
          placedByRole: user.role,
          placedByName: user.name,
        }),
      });
      const data = (await response.json()) as { customOrder?: CustomOrder; error?: string };

      if (!response.ok || !data.customOrder) {
        throw new Error(data.error ?? "Unable to create custom request.");
      }

      setStatusMessage(
        `${data.customOrder.id} created for customer ${data.customOrder.customerId}. Estimated range ${currency(data.customOrder.estimateLow)} to ${currency(
          data.customOrder.estimateHigh,
        )}.`,
      );
      setCustomForm((current) => ({ ...current, description: "", imageName: "", imageData: "" }));
      if (user.role === "admin") {
        await loadOrders();
      }
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Unable to create custom request.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function logout() {
    setUser(null);
    setScreen("login");
    setStatusMessage("");
  }

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="border-b border-black/10 bg-porcelain">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 md:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ruby">AurumFlow</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-normal text-ink md:text-4xl">
              Jewelry showroom ordering
            </h1>
          </div>
          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="border border-teal/30 bg-teal/10 px-3 py-2 text-sm font-semibold text-teal">
                {user.name} | {user.role}
              </span>
              <button
                type="button"
                onClick={() => setScreen("hub")}
                className="border border-black/15 bg-white px-4 py-2 text-sm font-semibold hover:border-teal"
              >
                Home
              </button>
              <button
                type="button"
                onClick={logout}
                className="border border-black/15 bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-graphite"
              >
                Logout
              </button>
            </div>
          ) : (
            <p className="max-w-xl text-sm leading-6 text-graphite">
              Login first, then move through product selection, order placement, or custom jewelry requests.
            </p>
          )}
        </div>
      </div>

      {screen === "login" ? (
        <LoginScreen
          email={email}
          password={password}
          role={loginRole}
          error={loginError}
          isSubmitting={isSubmitting}
          onEmailChange={setEmail}
          onPasswordChange={setPassword}
          onRoleChange={applyLoginPreset}
          onSubmit={handleLogin}
        />
      ) : (
        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-6 md:px-8">
          <Progress screen={screen} role={user?.role ?? "customer"} />
          {statusMessage ? (
            <div className="border-l-4 border-teal bg-teal/10 px-4 py-3 text-sm font-semibold text-teal">
              {statusMessage}
            </div>
          ) : null}

          {screen === "hub" && user ? (
            <HubScreen user={user} stockAlertCount={stockAlerts.length} onNavigate={setScreen} />
          ) : null}

          {screen === "categories" ? (
            <CategoryScreen
              categories={categories}
              products={products}
              selectedCategoryId={selectedCategoryId}
              onSelect={(categoryId) => {
                setSelectedCategoryId(categoryId);
                setSelectedProductId(products.find((product) => product.categoryId === categoryId)?.id ?? "");
                setScreen("products");
              }}
            />
          ) : null}

          {screen === "products" && selectedCategory ? (
            <ProductScreen
              category={selectedCategory}
              products={selectedProducts}
              selectedProduct={selectedProduct}
              orderForm={orderForm}
              isSubmitting={isSubmitting}
              role={user?.role ?? "customer"}
              userLocationId={user?.locationId}
              onBack={() => setScreen("categories")}
              onSelectProduct={(productId) => setSelectedProductId(productId)}
              onOrderFormChange={setOrderForm}
              onOrder={handleOrder}
            />
          ) : null}

          {screen === "custom" && user ? (
            <CustomOrderScreen
              categories={catalog?.categories || []}
              products={catalog?.products || []}
              customForm={customForm}
              estimate={customEstimate}
              isSubmitting={isSubmitting}
              onChange={setCustomForm}
              onSubmit={handleCustomOrder}
            />
          ) : null}

          {screen === "employee" && user?.role === "employee" ? (
            <EmployeeScreen
              user={user!}
              orders={orders}
              customOrders={customOrders}
              products={catalog?.products || []}
              onRefresh={loadOrders}
            />
          ) : null}

          {screen === "admin" && user?.role === "admin" ? (
            <AdminScreen
              categories={categories}
              products={products}
              stockAlerts={stockAlerts}
              orders={orders}
              customOrders={customOrders}
              onRefresh={loadOrders}
              onViewMessages={setSelectedConversationId}
            />
          ) : null}

          {screen === "warehouse" && user?.role === "warehouse" ? (
            <WarehouseScreen user={user} />
          ) : null}

          {screen === "customer" && user?.role === "customer" ? (
            <CustomerScreen
              categories={categories}
              orders={orders}
              customOrders={customOrders}
              user={user}
              onRefresh={loadOrders}
              onViewMessages={setSelectedConversationId}
            />
          ) : null}

          {selectedConversationId && user ? (
            <CustomOrderConversation
              customOrderId={selectedConversationId}
              user={user}
              onClose={() => setSelectedConversationId(null)}
            />
          ) : null}
        </div>
      )}
    </main>
  );
}

function LoginScreen({
  email,
  password,
  role,
  error,
  isSubmitting,
  onEmailChange,
  onPasswordChange,
  onRoleChange,
  onSubmit,
}: {
  email: string;
  password: string;
  role: Role;
  error: string;
  isSubmitting: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onRoleChange: (role: Role) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="mx-auto grid min-h-[calc(100vh-112px)] max-w-7xl items-center gap-8 px-5 py-8 md:px-8 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="grid gap-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-teal">Step 1</p>
          <h2 className="mt-2 max-w-2xl text-4xl font-semibold leading-tight text-ink md:text-6xl">
            Start with the right showroom role.
          </h2>
        </div>
        <div className="grid gap-3 text-sm leading-6 text-graphite md:grid-cols-2 xl:grid-cols-4">
          <InfoTile title="Customers" copy="Browse jewelry, place direct orders, and submit custom design requests." />
          <InfoTile title="Employees" copy="Assist walk-in customers and record orders from the showroom floor." />
          <InfoTile title="Admin" copy="Track orders, custom requests, and low-stock items that need attention." />
          <InfoTile title="Warehouse" copy="Fulfill Sourcing Tickets and manage raw material allocation." />
        </div>
      </div>

      <form onSubmit={onSubmit} className="border border-black/10 bg-white p-5 shadow-soft md:p-7">
        <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
          {(["customer", "employee", "admin", "warehouse"] as Role[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onRoleChange(option)}
              className={clsx(
                "border px-4 py-3 text-left text-sm font-semibold capitalize",
                role === option ? "border-teal bg-teal text-white" : "border-black/10 bg-porcelain hover:border-teal",
              )}
            >
              {loginPresets[option].label}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-semibold text-graphite">Email</span>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              className="h-12 px-4"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold text-graphite">Password</span>
            <input
              required
              type="password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              className="h-12 px-4"
            />
          </label>
        </div>

        {error ? <p className="mt-4 border-l-4 border-ruby bg-ruby/10 px-3 py-2 text-sm text-ruby">{error}</p> : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-6 h-12 w-full bg-ink px-5 text-sm font-semibold text-white hover:bg-graphite disabled:opacity-60"
        >
          {isSubmitting ? "Signing in" : "Continue"}
        </button>

        <p className="mt-4 text-xs leading-5 text-graphite">
          Demo credentials are prefilled when you choose a role.
        </p>
      </form>
    </section>
  );
}

function HubScreen({
  user,
  stockAlertCount,
  onNavigate,
}: {
  user: User;
  stockAlertCount: number;
  onNavigate: (screen: Screen) => void;
}) {
  return (
    <section className={clsx("grid gap-5", user.role === "warehouse" ? "md:grid-cols-1" : "md:grid-cols-3")}>
      {user.role !== "warehouse" && (
        <>
          <ActionTile
            step="Step 2"
            title="View products"
            copy="Pick a jewelry category, compare products, and review price breakdowns."
            action="Select category"
            onClick={() => onNavigate("categories")}
          />
          <ActionTile
            step="Custom"
            title="Request custom jewelry"
            copy="Capture category, description, image name, expected weight, budget, and contact details."
            action="Create request"
            onClick={() => onNavigate("custom")}
          />
        </>
      )}
      {user.role === "admin" ? (
        <ActionTile
          step="Admin"
          title="Orders and stock"
          copy={`${stockAlertCount} product alerts need review. See product orders and custom requests.`}
          action="Open dashboard"
          onClick={() => onNavigate("admin")}
        />
      ) : user.role === "customer" ? (
        <ActionTile
          step="Customer"
          title="My Orders"
          copy="View your past orders, track custom request statuses, and manage payments."
          action="View dashboard"
          onClick={() => onNavigate("customer")}
        />
      ) : user.role === "warehouse" ? (
        <ActionTile
          step="Warehouse"
          title="Warehouse Operations"
          copy="Review sourcing tickets, fulfill orders, and monitor raw material stock."
          action="Open portal"
          onClick={() => onNavigate("warehouse")}
        />
      ) : user.role === "employee" ? (
        <ActionTile
          step="Employee"
          title="RSO Portal"
          copy="Use this flow to support customers visiting the showroom, check stock, and route requests."
          action="Open portal"
          onClick={() => onNavigate("employee")}
        />
      ) : null}
    </section>
  );
}

function CategoryScreen({
  categories,
  products,
  selectedCategoryId,
  onSelect,
}: {
  categories: Category[];
  products: Product[];
  selectedCategoryId: string;
  onSelect: (categoryId: string) => void;
}) {
  return (
    <section className="grid gap-5">
      <SectionIntro eyebrow="Step 2" title="Select a jewelry category" copy="Each category has at least five backend products with stock and pricing details." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {categories.map((category) => {
          const categoryProducts = products.filter((product) => product.categoryId === category.id);
          const lowStock = categoryProducts.filter((product) => product.stockStatus !== "in-stock").length;

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelect(category.id)}
              className={clsx(
                "group grid min-h-[320px] grid-rows-[auto_1fr_auto] gap-4 border text-left hover:border-teal hover:bg-white overflow-hidden",
                selectedCategoryId === category.id ? "border-teal bg-white" : "border-black/10 bg-porcelain",
              )}
            >
              {category.imageUrl && (
                <div className="h-40 w-full overflow-hidden">
                  <img 
                    src={category.imageUrl} 
                    alt={category.name} 
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" 
                  />
                </div>
              )}
              <div className="px-5 pt-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ruby">
                  {categoryProducts.length} products
                </p>
                <h3 className="mt-2 text-2xl font-semibold">{category.name}</h3>
                <p className="mt-3 text-sm leading-6 text-graphite">{category.description}</p>
              </div>
              <div className="mt-auto flex items-center justify-between gap-3 px-5 pb-5 text-xs font-semibold">
                <span className="text-teal">{category.careNote}</span>
                {lowStock ? <span className="bg-ruby px-2 py-1 text-white">{lowStock} alert</span> : null}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ProductScreen({
  category,
  products,
  selectedProduct,
  orderForm,
  isSubmitting,
  role,
  userLocationId,
  onBack,
  onSelectProduct,
  onOrderFormChange,
  onOrder,
}: {
  category: Category;
  products: Product[];
  selectedProduct?: Product;
  orderForm: { quantity: number; customerName: string; customerPhone: string };
  isSubmitting: boolean;
  role: Role;
  userLocationId?: string;
  onBack: () => void;
  onSelectProduct: (productId: string) => void;
  onOrderFormChange: (value: { quantity: number; customerName: string; customerPhone: string }) => void;
  onOrder: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [networkInventory, setNetworkInventory] = useState<any[] | null>(null);
  const [isSearchingNetwork, setIsSearchingNetwork] = useState(false);

  const handleSearchNetwork = async () => {
    if (!selectedProduct) return;
    setIsSearchingNetwork(true);
    try {
      const res = await fetch(`/api/network-inventory?productCode=${selectedProduct.code}`);
      const data = await res.json();
      setNetworkInventory(data.inventory || []);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearchingNetwork(false);
    }
  };

  const handleAuthorizeIBT = async (sourceLocationId: string) => {
    if (!selectedProduct) return;
    try {
      await fetch('/api/ibt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productCode: selectedProduct.code,
          sourceLocationId,
          targetLocationId: userLocationId || 'LOC-A',
          quantity: 1,
        })
      });
      alert('IBT Authorized! The item is being transferred.');
      setNetworkInventory(null);
    } catch (e) {
      alert('Failed to authorize IBT');
    }
  };

  return (
    <section className="grid gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <SectionIntro eyebrow="Step 3" title={category.name} copy={category.description} />
        <button
          type="button"
          onClick={onBack}
          className="h-11 border border-black/15 bg-white px-4 text-sm font-semibold hover:border-teal"
        >
          Change category
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => onSelectProduct(product.id)}
              className={clsx(
                "overflow-hidden border bg-white text-left shadow-sm hover:border-teal",
                selectedProduct?.id === product.id ? "border-teal ring-2 ring-teal/20" : "border-black/10",
              )}
            >
              <div className="aspect-[4/3] overflow-hidden bg-mist">
                <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" />
              </div>
              <div className="grid gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-ruby">{product.code}</p>
                    <h3 className="mt-1 text-lg font-semibold">{product.name}</h3>
                  </div>
                  <span
                    className={clsx(
                      "whitespace-nowrap px-2 py-1 text-xs font-semibold",
                      product.stockStatus === "critical"
                        ? "bg-ruby text-white"
                        : product.stockStatus === "low-stock"
                          ? "bg-saffron text-white"
                          : "bg-teal/10 text-teal",
                    )}
                  >
                    {stockLabel(product)}
                  </span>
                </div>
                <p className="text-sm leading-6 text-graphite">{product.description}</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <Metric label="Weight" value={`${product.weightGrams} g`} />
                  <Metric label="Purity" value={product.purity} />
                  <Metric label="Stock" value={`${product.stock} unit${product.stock === 1 ? "" : "s"}`} />
                  <Metric label="Total" value={currency(product.totalPrice)} />
                </div>
              </div>
            </button>
          ))}
        </div>

        {selectedProduct ? (
          <aside className="grid gap-4 self-start border border-black/10 bg-white p-5 shadow-soft">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">Selected product</p>
              <h3 className="mt-2 text-2xl font-semibold">{selectedProduct.name}</h3>
              <p className="mt-1 text-sm font-semibold text-ruby">{selectedProduct.code}</p>
            </div>

            <div className="grid gap-2 text-sm">
              <Breakdown label="Gold value" detail={`${selectedProduct.weightGrams} g x ${currency(selectedProduct.ratePerGram)}`} value={selectedProduct.goldValue} />
              <Breakdown label="Making charges" detail={`${selectedProduct.makingRate}%`} value={selectedProduct.makingCharge} />
              <Breakdown label="Wastage" detail={`${selectedProduct.wastageRate}%`} value={selectedProduct.wastageCharge} />
              <Breakdown label="GST" detail={`${selectedProduct.gstRate}%`} value={selectedProduct.gstAmount} />
              <div className="mt-2 flex items-center justify-between border-t border-black/10 pt-3 text-lg font-semibold">
                <span>Total price</span>
                <span>{currency(selectedProduct.totalPrice)}</span>
              </div>
            </div>

            <form onSubmit={onOrder} className="grid gap-3 border-t border-black/10 pt-4">
              <label className="grid gap-2">
                <span className="text-sm font-semibold">Quantity</span>
                <input
                  required
                  type="number"
                  min="1"
                  max={Math.max(1, selectedProduct.stock)}
                  value={orderForm.quantity}
                  onChange={(event) =>
                    onOrderFormChange({ ...orderForm, quantity: Number(event.target.value) })
                  }
                  className="h-11 px-3"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold">
                  {role === "employee" ? "Walk-in customer name" : "Customer name"}
                </span>
                <input
                  required
                  value={orderForm.customerName}
                  onChange={(event) => onOrderFormChange({ ...orderForm, customerName: event.target.value })}
                  className="h-11 px-3"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold">Customer phone</span>
                <input
                  required
                  value={orderForm.customerPhone}
                  onChange={(event) => onOrderFormChange({ ...orderForm, customerPhone: event.target.value })}
                  className="h-11 px-3"
                />
              </label>
              <button
                type="submit"
                disabled={isSubmitting || selectedProduct.stock < 1}
                className="mt-2 h-12 bg-ink px-4 text-sm font-semibold text-white hover:bg-graphite disabled:opacity-60"
              >
                {selectedProduct.stock < 1 ? "Out of stock" : isSubmitting ? "Placing order" : "Place order"}
              </button>
            </form>

            {selectedProduct.stock < 1 && role === "employee" && (
              <div className="border-t border-black/10 pt-4 mt-2">
                <p className="text-sm font-semibold mb-2">Endless Aisle Options</p>
                {!networkInventory ? (
                  <button
                    onClick={handleSearchNetwork}
                    disabled={isSearchingNetwork}
                    className="w-full h-11 border border-teal text-teal text-sm font-semibold hover:bg-teal/5 disabled:opacity-50"
                  >
                    {isSearchingNetwork ? "Searching Network..." : "Search Network"}
                  </button>
                ) : (
                  <div className="space-y-3">
                    {networkInventory.filter(inv => inv.quantity > 0 && inv.location_id !== (userLocationId || 'LOC-A')).length > 0 ? (
                      networkInventory.filter(inv => inv.quantity > 0 && inv.location_id !== (userLocationId || 'LOC-A')).map(inv => (
                        <div key={inv.location_id} className="flex items-center justify-between p-3 border border-black/10 text-sm">
                          <div>
                            <div className="font-semibold">{inv.location_name}</div>
                            <div className="text-xs text-graphite">{inv.quantity} unit(s) available</div>
                          </div>
                          <button
                            onClick={() => handleAuthorizeIBT(inv.location_id)}
                            className="bg-teal text-white px-3 py-1.5 text-xs font-semibold hover:bg-teal/90"
                          >
                            Authorize IBT
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-ruby bg-ruby/5 p-3">
                        No network inventory available.
                        <button className="mt-2 w-full h-10 border border-ruby text-ruby font-semibold hover:bg-ruby/10">
                          Escalate to Admin for Production
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </aside>
        ) : null}
      </div>
    </section>
  );
}

function CustomOrderScreen({
  categories,
  products,
  customForm,
  estimate,
  isSubmitting,
  onChange,
  onSubmit,
}: {
  categories: Category[];
  products: Product[];
  customForm: CustomForm;
  estimate: { low: number; high: number };
  isSubmitting: boolean;
  onChange: (value: CustomForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const isFusion = customForm.modType === "Fusion";
  return (
    <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="self-start border border-black/10 bg-white p-5 shadow-soft">
        <SectionIntro
          eyebrow="Custom order"
          title="Capture the design request"
          copy="Required fields include category, description, weight, budget level, contact name, and contact phone."
        />
        <div className="mt-5 grid gap-3">
          <Metric label="Live estimate" value={`${currency(estimate.low)} to ${currency(estimate.high)}`} />
          <Metric label="Estimate includes" value="Gold rate, making, wastage, GST" />
          <Metric label="Status after submit" value="Design review" />
        </div>
      </div>

      <form onSubmit={onSubmit} className="grid gap-4 border border-black/10 bg-white p-5 shadow-soft md:p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Category</span>
            <select
              required
              value={customForm.categoryId}
              onChange={(event) => onChange({ ...customForm, categoryId: event.target.value })}
              className="h-12 px-3"
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Priority level</span>
            <select
              required
              value={customForm.priority}
              onChange={(event) => onChange({ ...customForm, priority: event.target.value as any })}
              className="h-12 px-3"
            >
              {["Regular", "Project Certainty", "Occasion", "Reorder"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Request type</span>
            <select
              required
              value={customForm.modType}
              onChange={(event) => onChange({ ...customForm, modType: event.target.value as any })}
              className="h-12 px-3"
            >
              {["Minor Mod", "Major Mod", "Fusion", "New Design"].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          {isFusion && (
            <label className="grid gap-2 md:col-span-2">
              <span className="text-sm font-semibold">Fusion Product (Select 2nd item to combine)</span>
              <select
                required
                value={customForm.fusionProductId || ""}
                onChange={(event) => onChange({ ...customForm, fusionProductId: event.target.value })}
                className="h-12 px-3"
              >
                <option value="" disabled>Select a product...</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.code})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Expected weight in grams</span>
            <input
              required
              type="number"
              min="0.1"
              step="0.1"
              value={customForm.requestedWeight}
              onChange={(event) => onChange({ ...customForm, requestedWeight: Number(event.target.value) })}
              className="h-12 px-3"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Price category</span>
            <select
              required
              value={customForm.budgetRange}
              onChange={(event) => onChange({ ...customForm, budgetRange: event.target.value })}
              className="h-12 px-3"
            >
              {Object.entries(budgetLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Occasion date</span>
            <input
              type="date"
              value={customForm.occasionDate}
              onChange={(event) => onChange({ ...customForm, occasionDate: event.target.value })}
              className="h-12 px-3"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Contact name</span>
            <input
              required
              value={customForm.contactName}
              onChange={(event) => onChange({ ...customForm, contactName: event.target.value })}
              className="h-12 px-3"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-semibold">Contact phone</span>
            <input
              required
              value={customForm.contactPhone}
              onChange={(event) => onChange({ ...customForm, contactPhone: event.target.value })}
              className="h-12 px-3"
            />
          </label>
        </div>

        <label className="grid gap-2">
          <span className="text-sm font-semibold">Reference image</span>
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (!file) {
                onChange({ ...customForm, imageName: "", imageData: "" });
                return;
              }

              const reader = new FileReader();
              reader.onload = () => {
                onChange({ ...customForm, imageName: file.name, imageData: String(reader.result ?? "") });
              };
              reader.readAsDataURL(file);
            }}
            className="px-3 py-3"
          />
          {customForm.imageName ? <span className="text-xs font-semibold text-teal">{customForm.imageName}</span> : null}
          {customForm.imageData ? (
            <img src={customForm.imageData} alt="Custom jewelry reference" className="h-28 w-28 object-cover" />
          ) : null}
        </label>

        <label className="grid gap-2">
          <span className="text-sm font-semibold">Product description</span>
          <textarea
            required
            minLength={20}
            value={customForm.description}
            onChange={(event) => onChange({ ...customForm, description: event.target.value })}
            placeholder="Mention design style, stone preference, finish, size, and any special details."
            className="min-h-32 px-3 py-3"
          />
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-12 bg-ink px-5 text-sm font-semibold text-white hover:bg-graphite disabled:opacity-60"
        >
          {isSubmitting ? "Submitting request" : "Submit custom request"}
        </button>
      </form>
    </section>
  );
}

function LiveAnalyticsDashboard({ categories }: { categories: Category[] }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics')
      .then(res => res.json())
      .then(json => {
        setData(json.analytics);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-8 text-center text-graphite">Loading Analytics...</div>;
  if (!data) return <div className="p-8 text-center text-ruby">Failed to load analytics</div>;

  return (
    <div className="grid gap-6">
      <Panel title="Sales & Revenue Pipeline">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Metric label="Total Estimated Revenue" value={currency(data.revenue.totalRevenue)} />
          <Metric label="Standard Orders Revenue" value={currency(data.revenue.standardOrdersRevenue)} />
          <Metric label="Custom Orders Pipeline" value={currency(data.revenue.customOrdersRevenue)} />
        </div>
      </Panel>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="COM Efficiency (Status)">
          <div className="space-y-3">
            {data.comEfficiency.statusCounts.map((s: any) => (
              <div key={s.status} className="flex justify-between items-center border-b border-black/10 pb-2">
                <span className="text-sm font-semibold">{s.status}</span>
                <span className="text-lg">{s.count}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="COM Efficiency (Priority)">
          <div className="space-y-3">
            {data.comEfficiency.priorityCounts.map((p: any) => (
              <div key={p.priority} className="flex justify-between items-center border-b border-black/10 pb-2">
                <span className="text-sm font-semibold">{p.priority}</span>
                <span className="text-lg">{p.count}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Inventory Health (Fastest Moving Categories)">
          <div className="space-y-3">
            {data.inventoryHealth.fastestMovingCategories.map((c: any) => {
               const catName = categories.find(cat => cat.id === c.category_id)?.name ?? c.category_id;
               return (
                <div key={c.category_id} className="flex justify-between items-center border-b border-black/10 pb-2">
                  <span className="text-sm font-semibold">{catName}</span>
                  <span className="text-lg">{c.count} orders</span>
                </div>
               );
            })}
          </div>
        </Panel>

        <Panel title="Warehouse Velocity">
          <div className="grid grid-cols-2 gap-4">
            <Metric label="Active/Pending Tickets" value={String(data.warehouseVelocity.activeTickets)} />
            <Metric label="Historically Resolved Tickets" value={String(data.warehouseVelocity.resolvedTickets)} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

function AdminScreen({
  categories,
  products,
  stockAlerts,
  orders,
  customOrders,
  onRefresh,
  onViewMessages,
}: {
  categories: Category[];
  products: Product[];
  stockAlerts: Product[];
  orders: Order[];
  customOrders: CustomOrder[];
  onRefresh: () => void;
  onViewMessages: (id: string) => void;
}) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [ledger, setLedger] = useState<any[]>([]);
  const [standardFilter, setStandardFilter] = useState<string>("All");
  const [customFilter, setCustomFilter] = useState<string>("All");
  const [activeTab, setActiveTab] = useState<"workflow" | "analytics">("workflow");

  const fetchLedger = () => fetch('/api/action-ledger').then(res => res.json()).then(data => setLedger(data.ledger || []));
  useEffect(() => { fetchLedger(); }, []);

  const categoryName = (categoryId: string) => categories.find((category) => category.id === categoryId)?.name ?? categoryId;

  async function updateWorkflow(id: string, action: string) {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/custom-orders/${id}/workflow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, actorRole: "admin" }),
      });
      if (response.ok) {
        onRefresh();
        fetchLedger();
      } else {
        const data = await response.json();
        throw new Error(data.error ?? "Failed to update workflow");
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update workflow");
    } finally {
      setIsUpdating(false);
    }
  }

  async function generateWarehouseTicket(relatedId: string, itemType: "custom_request" | "standard_order", priority: string = "Regular") {
    setIsUpdating(true);
    try {
      const response = await fetch('/api/warehouse-tickets', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: `TKT-${Date.now()}`, relatedId, itemType, priority }),
      });
      if (response.ok) {
        onRefresh();
        fetchLedger();
        alert("Warehouse Sourcing Ticket Generated!");
      } else {
        throw new Error("Failed to generate ticket");
      }
    } catch (e) {
      alert("Failed to generate ticket");
    } finally {
      setIsUpdating(false);
    }
  }

  const filteredOrders = standardFilter === "All" ? orders : orders.filter(o => o.status === standardFilter);
  const filteredCustomOrders = customFilter === "All" ? customOrders : customOrders.filter(co => co.status === customFilter);

  return (
    <section className="grid gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <SectionIntro eyebrow="Admin" title="Orders, requests, and inventory alerts" copy="Low stocks are highlighted because jewelry inventory can be limited by design and weight." />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("workflow")}
            className={clsx("h-11 px-4 text-sm font-semibold border border-black/15", activeTab === "workflow" ? "bg-ink text-white border-ink" : "bg-white hover:border-teal")}
          >
            Workflow & Orders
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("analytics")}
            className={clsx("h-11 px-4 text-sm font-semibold border border-black/15", activeTab === "analytics" ? "bg-ink text-white border-ink" : "bg-white hover:border-teal")}
          >
            Live Analytics
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="h-11 border border-black/15 bg-white px-4 text-sm font-semibold hover:border-teal"
          >
            Refresh
          </button>
        </div>
      </div>

      {activeTab === "analytics" ? (
        <LiveAnalyticsDashboard categories={categories} />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Metric label="Total products" value={String(products.length)} />
            <Metric label="Low stock alerts" value={String(stockAlerts.length)} />
            <Metric label="Product orders" value={String(orders.length)} />
            <Metric label="Custom requests" value={String(customOrders.length)} />
          </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel title="Inventory watchlist">
          <div className="grid gap-3">
            {stockAlerts.map((product) => (
              <div
                key={product.id}
                className={clsx(
                  "grid gap-3 border p-3 md:grid-cols-[96px_1fr_auto]",
                  product.stockStatus === "critical" ? "border-ruby bg-ruby/10" : "border-saffron bg-saffron/10",
                )}
              >
                <img src={product.imageUrl} alt={product.name} className="h-24 w-24 object-cover" />
                <div>
                  <p className="text-xs font-semibold text-ruby">{product.code}</p>
                  <h3 className="text-lg font-semibold">{product.name}</h3>
                  <p className="text-sm text-graphite">{categoryName(product.categoryId)}</p>
                </div>
                <div className="text-left md:text-right">
                  <p className="text-sm font-semibold">{stockLabel(product)}</p>
                  <p className="mt-1 text-2xl font-semibold">{product.stock}</p>
                  <p className="text-xs text-graphite">reorder at {product.reorderLevel}</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Recent product orders">
          <div className="mb-4 flex flex-wrap gap-2">
            {["All", "Pending", "Confirmed", "Ready for pickup"].map((status) => (
              <button
                key={status}
                onClick={() => setStandardFilter(status)}
                className={clsx(
                  "px-3 py-1 text-xs font-semibold rounded-full border",
                  standardFilter === status ? "bg-ink text-white border-ink" : "bg-white text-graphite border-black/10 hover:border-black/30"
                )}
              >
                {status}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-xs uppercase tracking-[0.14em] text-graphite">
                  <th className="py-3 pr-3">Order</th>
                  <th className="py-3 pr-3">Product</th>
                  <th className="py-3 pr-3">Customer ID</th>
                  <th className="py-3 pr-3">Customer</th>
                  <th className="py-3 pr-3">Total</th>
                  <th className="py-3 pr-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="border-b border-black/10">
                    <td className="py-3 pr-3 font-semibold">{order.id}</td>
                    <td className="py-3 pr-3">
                      {order.productName}
                      <span className="block text-xs text-graphite">{order.productCode}</span>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{order.customerId}</td>
                    <td className="py-3 pr-3">
                      {order.customerName}
                      <span className="block text-xs text-graphite">{order.customerPhone}</span>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{currency(order.total)}</td>
                    <td className="py-3 pr-3">{order.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel title="Custom jewelry requests">
        <div className="mb-4 flex flex-wrap gap-2">
          {["All", "Enquiry received", "COM Feasibility Queue", "CAD Approval Queue", "Enquiry approved", "Clarification", "Advance pending", "Advance paid", "Manufacturing"].map((status) => (
            <button
              key={status}
              onClick={() => setCustomFilter(status)}
              className={clsx(
                "px-3 py-1 text-xs font-semibold rounded-full border",
                customFilter === status ? "bg-ink text-white border-ink" : "bg-white text-graphite border-black/10 hover:border-black/30"
              )}
            >
              {status}
            </button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {filteredCustomOrders.length === 0 ? (
            <p className="text-sm text-graphite">No custom requests yet.</p>
          ) : (
            filteredCustomOrders.map((request) => (
              <div key={request.id} className="border border-black/10 bg-porcelain p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-ruby">{request.id}</p>
                    <h3 className="mt-1 text-lg font-semibold">{categoryName(request.categoryId)}</h3>
                  </div>
                  <span className="bg-teal/10 px-2 py-1 text-xs font-semibold text-teal">{request.status}</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-graphite">{request.description}</p>
                {request.imageData ? (
                  <img
                    src={request.imageData}
                    alt={`${request.id} reference`}
                    className="mt-4 h-32 w-32 object-cover"
                  />
                ) : null}
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <Metric label="Weight" value={`${request.requestedWeight} g`} />
                  <Metric label="Budget" value={budgetLabels[request.budgetRange] ?? request.budgetRange} />
                  <Metric label="Estimate" value={`${currency(request.estimateLow)} to ${currency(request.estimateHigh)}`} />
                  <Metric label="Customer ID" value={request.customerId} />
                  <Metric label="Contact" value={request.contactName} />
                </div>
                <p className="mt-3 text-xs text-graphite">
                  Submitted {dateLabel(request.createdAt)} by {request.placedByName}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-black/10 pt-4">
                  {request.status !== "Enquiry received" && (
                    <button
                      onClick={() => onViewMessages(request.id)}
                      className="border border-teal bg-teal/5 text-teal px-3 py-1.5 text-xs font-semibold hover:bg-teal hover:text-white"
                    >
                      Open Chat
                    </button>
                  )}
                  {request.status === "Enquiry received" && (
                    <button
                      onClick={() => updateWorkflow(request.id, "approve_enquiry")}
                      disabled={isUpdating}
                      className="border border-black/15 bg-white px-3 py-1.5 text-xs font-semibold hover:border-teal disabled:opacity-50"
                    >
                      Approve Enquiry
                    </button>
                  )}
                  {request.status === "COM Feasibility Queue" && (
                    <>
                      <button
                        onClick={() => updateWorkflow(request.id, "com_approve_cad")}
                        disabled={isUpdating}
                        className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite disabled:opacity-50"
                      >
                        Approve & Request CAD
                      </button>
                      <button
                        onClick={() => updateWorkflow(request.id, "com_reject")}
                        disabled={isUpdating}
                        className="border border-ruby bg-white px-3 py-1.5 text-xs font-semibold text-ruby hover:bg-ruby hover:text-white disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {["Enquiry approved", "Clarification"].includes(request.status) && (
                    <>
                      <button
                        onClick={() => updateWorkflow(request.id, "request_clarification")}
                        disabled={isUpdating}
                        className="border border-black/15 bg-white px-3 py-1.5 text-xs font-semibold hover:border-teal disabled:opacity-50"
                      >
                        Request Clarification
                      </button>
                      <button
                        onClick={() => updateWorkflow(request.id, "final_approve")}
                        disabled={isUpdating}
                        className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite disabled:opacity-50"
                      >
                        Final Approve
                      </button>
                    </>
                  )}
                  {request.status === "Advance pending" && (
                    <button
                      onClick={() => updateWorkflow(request.id, "mark_advance_paid")}
                      disabled={isUpdating}
                      className="border border-black/15 bg-white px-3 py-1.5 text-xs font-semibold hover:border-teal disabled:opacity-50"
                    >
                      Mark Advance Paid
                    </button>
                  )}
                  {request.status === "Advance paid" && (
                    <>
                      <button
                        onClick={() => updateWorkflow(request.id, "start_manufacturing")}
                        disabled={isUpdating}
                        className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite disabled:opacity-50"
                      >
                        Start Manufacturing (Local)
                      </button>
                      <button
                        onClick={() => generateWarehouseTicket(request.id, "custom_request", request.priority)}
                        disabled={isUpdating}
                        className="bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal/90 disabled:opacity-50"
                      >
                        Generate Warehouse Ticket
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </Panel>
      <ActionLedgerTimeline ledger={ledger} />
        </>
      )}
    </section>
  );
}

function Progress({ screen, role }: { screen: Screen; role: Role }) {
  const steps = [
    { key: "hub", label: "Choose flow" },
    { key: "categories", label: "Category" },
    { key: "products", label: "Products" },
    { key: "custom", label: "Custom request" },
    ...(role === "employee" ? [{ key: "employee", label: "RSO Portal" }] : []),
    ...(role === "admin" ? [{ key: "admin", label: "Admin" }] : []),
    ...(role === "customer" ? [{ key: "customer", label: "My Orders" }] : []),
    ...(role === "warehouse" ? [{ key: "warehouse", label: "Warehouse" }] : []),
  ];

  return (
    <nav className="flex flex-wrap gap-2">
      {steps.map((step) => (
        <span
          key={step.key}
          className={clsx(
            "border px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em]",
            screen === step.key ? "border-teal bg-teal text-white" : "border-black/10 bg-white text-graphite",
          )}
        >
          {step.label}
        </span>
      ))}
    </nav>
  );
}

function SectionIntro({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ruby">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-normal md:text-4xl">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-graphite">{copy}</p>
    </div>
  );
}

function ActionTile({
  step,
  title,
  copy,
  action,
  onClick,
}: {
  step: string;
  title: string;
  copy: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid min-h-[240px] gap-5 border border-black/10 bg-white p-5 text-left shadow-sm hover:border-teal"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ruby">{step}</p>
        <h3 className="mt-2 text-2xl font-semibold">{title}</h3>
        <p className="mt-3 text-sm leading-6 text-graphite">{copy}</p>
      </div>
      <span className="mt-auto inline-flex w-fit bg-ink px-4 py-2 text-sm font-semibold text-white">{action}</span>
    </button>
  );
}

function InfoTile({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="border border-black/10 bg-white/70 p-4">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2">{copy}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-black/10 bg-porcelain p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-graphite">{label}</p>
      <p className="mt-1 break-words text-base font-semibold text-ink">{value}</p>
    </div>
  );
}

function Breakdown({ label, detail, value }: { label: string; detail: string; value: number }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-black/10 py-2">
      <div>
        <p className="font-semibold">{label}</p>
        <p className="text-xs text-graphite">{detail}</p>
      </div>
      <p className="whitespace-nowrap font-semibold">{currency(value)}</p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-black/10 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {children}
    </div>
  );
}
function CustomerScreen({
  categories,
  orders,
  customOrders,
  user,
  onRefresh,
  onViewMessages,
}: {
  categories: Category[];
  orders: Order[];
  customOrders: CustomOrder[];
  user: User;
  onRefresh: () => void;
  onViewMessages: (id: string) => void;
}) {
  const categoryName = (categoryId: string) => categories.find((category) => category.id === categoryId)?.name ?? categoryId;
  
  const [standardFilter, setStandardFilter] = useState<string>("Active");
  const [customFilter, setCustomFilter] = useState<string>("Active");

  const myOrders = orders.filter((o) => o.customerName === user.name).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const filteredOrders = myOrders.filter(o => {
    if (standardFilter === "All") return true;
    if (standardFilter === "Active") return ["Pending", "Confirmed"].includes(o.status);
    if (standardFilter === "Completed") return ["Ready for pickup"].includes(o.status);
    return true;
  });

  const myCustomOrders = customOrders.filter((o) => o.contactName === user.name).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const filteredCustomOrders = myCustomOrders.filter(o => {
    if (customFilter === "All") return true;
    if (customFilter === "Active") return !["Manufacturing", "Delivered"].includes(o.status);
    if (customFilter === "Completed") return ["Manufacturing", "Delivered"].includes(o.status);
    return true;
  });

  return (
    <section className="grid gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <SectionIntro eyebrow="Dashboard" title="My Orders & Requests" copy="Track the status of your standard orders and custom jewelry requests." />
        <button
          type="button"
          onClick={onRefresh}
          className="h-11 border border-black/15 bg-white px-4 text-sm font-semibold hover:border-teal"
        >
          Refresh
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel title="Standard Orders">
          <div className="mb-4 flex flex-wrap gap-2">
            {["Active", "Completed", "All"].map((status) => (
              <button
                key={status}
                onClick={() => setStandardFilter(status)}
                className={clsx(
                  "px-3 py-1 text-xs font-semibold rounded-full border",
                  standardFilter === status ? "bg-ink text-white border-ink" : "bg-white text-graphite border-black/10 hover:border-black/30"
                )}
              >
                {status}
              </button>
            ))}
          </div>
          <div className="grid gap-3">
             {filteredOrders.length === 0 ? (
                <p className="text-sm text-graphite">No {standardFilter.toLowerCase()} standard orders found.</p>
             ) : (
                filteredOrders.map(order => (
                  <div key={order.id} className="border border-black/10 bg-porcelain p-4">
                     <div className="flex justify-between items-start">
                        <div>
                           <p className="text-xs font-semibold text-ruby">{order.id}</p>
                           <h3 className="text-lg font-semibold">{order.productName}</h3>
                        </div>
                        <span className="bg-teal/10 px-2 py-1 text-xs font-semibold text-teal">{order.status}</span>
                     </div>
                     <p className="mt-1 text-sm text-graphite">Quantity: {order.quantity} | Total: {currency(order.total)}</p>
                  </div>
                ))
             )}
          </div>
        </Panel>

        <Panel title="Custom Requests">
          <div className="mb-4 flex flex-wrap gap-2">
            {["Active", "Completed", "All"].map((status) => (
              <button
                key={status}
                onClick={() => setCustomFilter(status)}
                className={clsx(
                  "px-3 py-1 text-xs font-semibold rounded-full border",
                  customFilter === status ? "bg-ink text-white border-ink" : "bg-white text-graphite border-black/10 hover:border-black/30"
                )}
              >
                {status}
              </button>
            ))}
          </div>
          <div className="grid gap-3">
            {filteredCustomOrders.length === 0 ? (
                <p className="text-sm text-graphite">No {customFilter.toLowerCase()} custom requests found.</p>
            ) : (
                filteredCustomOrders.map((request) => (
                  <div key={request.id} className="border border-black/10 bg-white p-4 shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-semibold text-ruby">{request.id}</p>
                        <h3 className="text-lg font-semibold">{categoryName(request.categoryId)}</h3>
                      </div>
                      <span className="bg-teal/10 px-2 py-1 text-xs font-semibold text-teal">{request.status}</span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-graphite">{request.description}</p>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                      <Metric label="Weight" value={`${request.requestedWeight} g`} />
                      <Metric label="Estimate" value={`${currency(request.estimateLow)} to ${currency(request.estimateHigh)}`} />
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {request.status !== "Enquiry received" && (
                        <button
                          onClick={() => onViewMessages(request.id)}
                          className="border border-teal text-teal px-3 py-1.5 text-xs font-semibold hover:bg-teal hover:text-white"
                        >
                          Open Discussion
                        </button>
                      )}

                      {request.status === "Advance pending" && (
                        <button
                          onClick={async () => {
                            try {
                              const response = await fetch(`/api/custom-orders/${request.id}/workflow`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "mark_advance_paid", actorRole: "customer" }),
                              });
                              if (!response.ok) throw new Error("Failed to pay advance");
                              onRefresh();
                            } catch(e) {
                              alert(e instanceof Error ? e.message : "Error paying advance");
                            }
                          }}
                          className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite"
                        >
                          Pay Advance
                        </button>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </Panel>
      </div>
    </section>
  );
}function CustomOrderConversation({
  customOrderId,
  user,
  onClose,
}: {
  customOrderId: string;
  user: User;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<CustomOrderMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const fetchMessages = useMemo(() => async () => {
    try {
      const response = await fetch(`/api/custom-orders/${customOrderId}/messages`);
      const data = await response.json();
      if (response.ok) {
        setMessages(data.messages);
      }
    } catch (e) {
      console.error("Failed to fetch messages", e);
    } finally {
      setIsLoading(false);
    }
  }, [customOrderId]);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 5000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!newMessage.trim() || isSending) return;

    setIsSending(true);
    try {
      const response = await fetch(`/api/custom-orders/${customOrderId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderRole: user.role,
          senderName: user.name,
          message: newMessage,
        }),
      });
      if (response.ok) {
        setNewMessage("");
        await fetchMessages();
      }
    } catch (e) {
      console.error("Failed to send message", e);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="flex h-full max-h-[600px] w-full max-w-2xl flex-col bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-black/10 p-4">
          <div>
            <h3 className="text-lg font-semibold text-ink">Conversation: {customOrderId}</h3>
            <p className="text-xs text-graphite uppercase tracking-wider font-semibold">Discussion with Store</p>
          </div>
          <button onClick={onClose} className="p-2 text-graphite hover:text-ink">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-porcelain">
          {isLoading ? (
            <p className="text-center text-sm text-graphite">Loading messages...</p>
          ) : messages.length === 0 ? (
            <p className="text-center text-sm text-graphite">No messages yet. Start the discussion.</p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={clsx(
                  "flex flex-col max-w-[80%]",
                  msg.senderRole === user.role ? "ml-auto items-end" : "mr-auto items-start"
                )}
              >
                <div
                  className={clsx(
                    "px-4 py-2 text-sm shadow-sm",
                    msg.senderRole === user.role ? "bg-ink text-white" : "bg-white text-ink border border-black/10"
                  )}
                >
                  <p className="leading-6">{msg.message}</p>
                </div>
                <p className="mt-1 text-[10px] uppercase tracking-wider font-semibold text-graphite">
                  {msg.senderName} ({msg.senderRole}) • {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSendMessage} className="border-t border-black/10 p-4 bg-white flex gap-2">
          <input
            required
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message..."
            className="flex-1 h-12 px-4 bg-porcelain"
            disabled={isSending}
          />
          <button
            type="submit"
            disabled={isSending || !newMessage.trim()}
            className="bg-teal text-white px-6 font-semibold text-sm hover:bg-teal/90 disabled:opacity-50"
          >
            {isSending ? "..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
function ActionLedgerTimeline({ ledger }: { ledger: any[] }) {
  return (
    <div className="border border-black/10 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-xl font-semibold">Action Ledger</h3>
        <p className="mt-1 text-sm text-graphite">Real-time audit log of all global system actions.</p>
      </div>
      <div className="max-h-96 overflow-y-auto pl-2">
        {ledger.map((l: any) => {
          const isRestock = l.action_type.includes("RESTOCK");
          const isMfg = l.action_type.includes("TICKET") || l.action_type.includes("WORKFLOW");
          const isIbt = l.action_type.includes("IBT");

          const dotColor = isRestock ? "bg-emerald-500" : isMfg ? "bg-purple-500" : isIbt ? "bg-blue-500" : "bg-gray-500";
          const badgeBg = isRestock ? "bg-emerald-50 text-emerald-700 border-emerald-200" : isMfg ? "bg-purple-50 text-purple-700 border-purple-200" : isIbt ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-gray-50 text-gray-700 border-gray-200";

          return (
            <div key={l.id} className="relative pl-6 pb-6 border-l-2 border-black/5 last:border-l-transparent last:pb-0">
              <div className={clsx("absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white", dotColor)} />
              
              <div className="text-xs text-graphite/70 mb-1.5 font-mono">
                {new Date(l.created_at).toLocaleString()}
              </div>
              
              <div className="text-sm leading-relaxed">
                <span className={clsx("inline-block border px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider mr-2 align-middle", badgeBg)}>
                  {l.action_type.replace(/_/g, " ")}
                </span>
                <span className="text-ink align-middle">{l.description}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WarehouseScreen({ user }: { user: User }) {
  const [tickets, setTickets] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [restockAmounts, setRestockAmounts] = useState<Record<string, string>>({});

  const handleRestock = async (materialId: string) => {
    const qty = parseFloat(restockAmounts[materialId]);
    if (!qty || qty <= 0) return alert("Please enter a valid quantity to restock.");
    
    await fetch('/api/raw-materials/restock', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ materialId, quantity: qty })
    });
    
    setRestockAmounts(prev => ({ ...prev, [materialId]: "" }));
    fetch('/api/raw-materials').then(res => res.json()).then(data => setMaterials(data.rawMaterials || []));
    fetch('/api/action-ledger').then(res => res.json()).then(data => setLedger(data.ledger || []));
  };

  useEffect(() => {
    fetch('/api/warehouse-tickets').then(res => res.json()).then(data => setTickets(data.tickets || []));
    fetch('/api/raw-materials').then(res => res.json()).then(data => setMaterials(data.rawMaterials || []));
    fetch('/api/action-ledger').then(res => res.json()).then(data => setLedger(data.ledger || []));
  }, []);

  const handleResolve = async (id: string) => {
    await fetch(`/api/warehouse-tickets/${id}/resolve`, { method: "POST" });
    fetch('/api/warehouse-tickets').then(res => res.json()).then(data => setTickets(data.tickets || []));
    fetch('/api/raw-materials').then(res => res.json()).then(data => setMaterials(data.rawMaterials || []));
    fetch('/api/action-ledger').then(res => res.json()).then(data => setLedger(data.ledger || []));
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-serif">Warehouse Portal</h2>
        <p className="mt-2 text-graphite">Manage sourcing tickets and raw materials.</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <section className="bg-white border border-black/10 p-6">
          <h3 className="text-xl font-semibold mb-4">Raw Materials</h3>
          <div className="space-y-3">
            {materials.map((m: any) => (
              <div key={m.id} className="grid grid-cols-[1fr_auto] gap-4 items-center border-b pb-4">
                <div>
                  <div className="font-semibold">{m.name}</div>
                  <div className="text-sm text-graphite font-mono">Current: {m.quantity} {m.unit}</div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    placeholder={`+ ${m.unit}`}
                    value={restockAmounts[m.id] || ""}
                    onChange={(e) => setRestockAmounts(prev => ({ ...prev, [m.id]: e.target.value }))}
                    className="w-20 h-9 px-2 text-sm border border-black/20"
                  />
                  <button onClick={() => handleRestock(m.id)} className="h-9 px-3 bg-teal text-white text-xs font-semibold hover:bg-teal/90">
                    Restock
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-black/10 p-6">
          <h3 className="text-xl font-semibold mb-4">Sourcing Tickets</h3>
          <div className="space-y-3">
            {[...tickets].sort((a: any, b: any) => {
              const pWeight: Record<string, number> = { "Reorder": 4, "Occasion": 3, "Project Certainty": 2, "Regular": 1 };
              return (pWeight[b.priority] ?? 1) - (pWeight[a.priority] ?? 1);
            }).map((t: any) => (
              <div key={t.id} className="flex justify-between items-center border-b pb-2">
                <div>
                  <div className="font-semibold">{t.id} <span className="text-xs ml-2 font-normal text-ruby border border-ruby/30 px-1 rounded-sm">{t.priority}</span></div>
                  <div className="text-sm text-graphite">{t.item_type} - {t.related_id}</div>
                </div>
                {t.status === 'Pending' ? (
                  <button onClick={() => handleResolve(t.id)} className="px-4 py-2 bg-teal text-white text-sm font-semibold hover:bg-teal/90">
                    Allocate Materials
                  </button>
                ) : (
                  <span className="text-sm font-semibold text-green-600">Resolved</span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <ActionLedgerTimeline ledger={ledger} />
    </div>
  );
}

function EmployeeScreen({
  user,
  orders,
  customOrders,
  products,
  onRefresh,
}: {
  user: User;
  orders: Order[];
  customOrders: CustomOrder[];
  products: Product[];
  onRefresh: () => void;
}) {
  const [isUpdating, setIsUpdating] = useState(false);

  const priorityWeight: Record<string, number> = {
    "Reorder": 4,
    "Occasion": 3,
    "Project Certainty": 2,
    "Regular": 1,
  };

  const pendingOrders = orders
    .filter((o) => o.status === "Pending")
    .sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);

  const activeCustomRequests = customOrders
    .filter((co) => ["Enquiry received", "CAD Approval Queue"].includes(co.status))
    .sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);

  async function authorizeIBT(productCode: string) {
    setIsUpdating(true);
    await fetch("/api/ibt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productCode,
        sourceLocationId: "LOC-W", // Pull from warehouse if possible
        targetLocationId: user.locationId || "LOC-A",
        quantity: 1,
      }),
    });
    onRefresh();
    setIsUpdating(false);
  }

  async function generateWarehouseTicket(relatedId: string, itemType: "custom_request" | "standard_order", priority: string = "Regular") {
    setIsUpdating(true);
    await fetch("/api/warehouse-tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ relatedId, itemType, priority }),
    });
    onRefresh();
    setIsUpdating(false);
  }

  async function updateWorkflow(id: string, action: string) {
    setIsUpdating(true);
    await fetch(`/api/custom-orders/${id}/workflow`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    onRefresh();
    setIsUpdating(false);
  }

  return (
    <div className="grid gap-8">
      <SectionIntro
        eyebrow="Retail Store Operations"
        title="Employee Dashboard"
        copy="Manage standard orders and route custom requests."
      />

      <Panel title="Standard Orders Queue">
        <div className="grid gap-4">
          {pendingOrders.length === 0 ? (
            <p className="text-sm text-graphite">No pending standard orders.</p>
          ) : (
            pendingOrders.map((order) => (
              <div key={order.id} className="border border-black/10 bg-white p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-sm">{order.productName} ({order.productCode})</h3>
                    <p className="text-xs text-graphite">Customer: {order.customerName}</p>
                    <p className="text-xs font-semibold text-ruby mt-1">Priority: {order.priority}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => authorizeIBT(order.productCode)}
                      disabled={isUpdating}
                      className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite disabled:opacity-50"
                    >
                      Authorize IBT
                    </button>
                    <button
                      onClick={() => generateWarehouseTicket(order.id, "standard_order", order.priority)}
                      disabled={isUpdating}
                      className="bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal/90 disabled:opacity-50"
                    >
                      Escalate to Mfg
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Panel>

      <Panel title="Custom Requests & CAD Approvals">
        <div className="grid gap-4">
          {activeCustomRequests.length === 0 ? (
            <p className="text-sm text-graphite">No active custom requests.</p>
          ) : (
            activeCustomRequests.map((req) => (
              <div key={req.id} className="border border-black/10 bg-white p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-sm">Req: {req.id}</h3>
                    <p className="text-xs text-graphite">Type: {req.modType}</p>
                    <p className="text-xs text-graphite">Status: {req.status}</p>
                    <p className="text-xs font-semibold text-ruby mt-1">Priority: {req.priority}</p>
                  </div>
                  <div className="flex gap-2">
                    {req.status === "Enquiry received" && req.modType === "Minor Mod" && (
                      <button
                        onClick={() => updateWorkflow(req.id, "send_to_manufacturing")}
                        disabled={isUpdating}
                        className="bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal/90 disabled:opacity-50"
                      >
                        Send Direct to Mfg
                      </button>
                    )}
                    {req.status === "Enquiry received" && req.modType !== "Minor Mod" && (
                      <button
                        onClick={() => updateWorkflow(req.id, "send_to_com")}
                        disabled={isUpdating}
                        className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite disabled:opacity-50"
                      >
                        Send to COM for Feasibility
                      </button>
                    )}
                    {req.status === "CAD Approval Queue" && (
                      <button
                        onClick={() => updateWorkflow(req.id, "cad_customer_approve")}
                        disabled={isUpdating}
                        className="bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-graphite disabled:opacity-50"
                      >
                        Customer Approved (Send to Mfg)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Panel>
    </div>
  );
}
