# AurumFlow Jewelry Showroom

A sequential jewelry ordering website built with Next.js and Tailwind CSS.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Demo Logins

| Role | Email | Password |
| --- | --- | --- |
| Customer | `customer@aurum.test` | `customer123` |
| Employee | `employee@aurum.test` | `employee123` |
| Admin | `admin@aurum.test` | `admin123` |

## Included Flows

- Login by role: customer, employee, or admin.
- Sequential ordering: login, choose flow, select category, view products, place order.
- Five jewelry categories with five products each.
- Backend-stored product data with product code, weight, purity, making charge, wastage, GST, stock, and total price.
- Employee-assisted orders for physical showroom customers.
- Custom jewelry request form with required category, description, weight, budget, contact fields, optional date, and optional reference image storage.
- Admin dashboard for product orders, custom requests, and low-stock/critical-stock highlights.

## Database

Orders and custom jewelry requests are saved in `jewelry-orders.db`, a local SQLite database created automatically when the API runs. SQLite may also create `jewelry-orders.db-wal` and `jewelry-orders.db-shm` while the server is active.
