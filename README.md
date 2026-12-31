# KASHÉ – The Art of Scent

Online store for **KASHÉ by Kasish**: luxury candles and home fragrance.

- `client/`: website and admin panel (Next.js 14, Tailwind CSS)
- `server/`: REST API (Node.js, Express, MongoDB/Mongoose)
- `docs/`: [Deployment guide](docs/DEPLOYMENT.md) · [Email & payment setup](docs/INTEGRATIONS.md)

## Features
Storefront with shop filters, product pages, cart, checkout (Razorpay + Cash on Delivery), customer accounts, order tracking, wishlist, reviews, blog, newsletter and contact. Admin panel at `/admin` for products, categories, orders, inventory, customers, coupons, reviews, blog, messages and store settings (coming-soon mode, checkout switch, shipping, policies, FAQ).

## Run on your computer
Requirements: Node.js 22, a MongoDB Atlas database.

```bash
# 1. Server
cd server
cp .env.example .env        # then fill in MONGODB_URI and JWT_SECRET
npm install
npm run seed                # categories + store settings
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' npm run create-admin
npm run dev                 # http://localhost:5000

# 2. Website (second terminal)
cd client
cp .env.example .env.local
npm install
npm run dev                 # http://localhost:3000
```

On Windows PowerShell, create the admin with:
`$env:ADMIN_EMAIL='you@example.com'; $env:ADMIN_PASSWORD='a-strong-password'; npm run create-admin`

### Useful commands (in `server/`)
| Command | What it does |
|---|---|
| `npm run samples` / `npm run samples -- --remove` | Add / remove the 12 sample products |
| `npm run samples:blog` / `npm run samples:blog -- --remove` | Add / remove the 5 sample blog articles |
| `npm run test:db` | Run the API test suite on a separate `kashe_test` database |

## Security notes
- Never commit `.env` / `.env.local` (already in `.gitignore`).
- All prices and payments are verified on the server. Razorpay payments require a valid signature **and** confirmation from the Razorpay API.
