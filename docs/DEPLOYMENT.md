# Deploying KASHÉ for free (Vercel + Render + MongoDB Atlas)

| Part | Service | Free plan |
|---|---|---|
| Website (Next.js, `client/`) | **Vercel** | Hobby |
| Server / API (Express, `server/`) | **Render** | Free web service |
| Database | **MongoDB Atlas** | M0 (already set up) |
| Email | **Brevo** | 300 emails/day |

> **Important limits of the free plans**
> - **Vercel Hobby is for personal / non-commercial use only** (Vercel Terms of Service, section 4). It is fine for hosting the site as a preview while checkout is closed. **Before you start taking orders, upgrade the Vercel project to Pro (US$20/month)** or move the website to a host that allows commercial use.
> - **Render Free sleeps after ~15 minutes without visitors.** The next visit wakes it in about a minute. Step 7 keeps it awake.
> - **Render Free blocks email ports 25, 465 and 587**, so Gmail SMTP does not work there. Step 6 uses Brevo on port **2525** instead.

Total time: about 45 minutes. Do the steps in order.

---

## Step 1 – Put the code on GitHub

1. Create a free account at <https://github.com/signup> (skip if you have one).
2. Click **+ → New repository**.
   - Name: `kashe-store`
   - Visibility: **Private**
   - Do **not** add a README, .gitignore or licence (the project already has them).
   - Click **Create repository**.
3. In a terminal, in the project folder `C:\Kasish\Kasish Candle`, run (replace `YOUR-USERNAME`):
   ```
   git remote add origin https://github.com/YOUR-USERNAME/kashe-store.git
   git push -u origin main
   ```
   A browser window asks you to sign in to GitHub the first time.
4. Refresh the GitHub page. You should see `client`, `server`, `docs`. **Check that there is no `.env` or `.env.local` file**. They are excluded on purpose and must never be uploaded.

---

## Step 2 – Prepare MongoDB Atlas

1. Open <https://cloud.mongodb.com> → your project.
2. **Security → Network Access → Add IP Address → Allow Access from Anywhere** (`0.0.0.0/0`) → **Confirm**.
   Render's free plan has no fixed IP address, so this is required. Your database stays protected by the username and password.
3. **Change the database password** (the old one was shared in chat):
   - **Security → Database Access → kashe_app → Edit → Edit Password → Autogenerate Secure Password**. Copy it, then **Update User**.
   - Update `MONGODB_URI` in your local `server/.env` with the new password, so your computer keeps working.
   - You'll paste the same connection string into Render in Step 3.

---

## Step 3 – Deploy the server on Render

1. Sign up at <https://dashboard.render.com/register> using **GitHub**.
2. **New + → Web Service → Git Provider → connect `kashe-store`** (allow Render to access the repository).
3. Fill in:

   | Field | Value |
   |---|---|
   | Name | `kashe-api` |
   | Region | **Singapore** (closest to India) |
   | Branch | `main` |
   | Root Directory | `server` |
   | Runtime / Language | Node |
   | Build Command | `npm ci` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |

4. Under **Advanced → Health Check Path**, enter `/api/health`.
5. Under **Environment Variables**, add these (**Add from .env** lets you paste several at once):

   ```
   NODE_ENV=production
   MONGODB_URI=mongodb+srv://kashe_app:NEW_PASSWORD@kashe.dlro0lq.mongodb.net/kashe?retryWrites=true&w=majority&appName=Kashe
   JWT_SECRET=PASTE_A_NEW_LONG_RANDOM_STRING
   JWT_EXPIRES_IN=7d
   CLIENT_URL=https://kashe-store.vercel.app
   TRUST_PROXY=2
   CROSS_SITE_COOKIES=false
   ADMIN_NOTIFY_EMAIL=kashebykasish@gmail.com
   EMAIL_FROM=KASHÉ <kashebykasish@gmail.com>
   ```
   - **JWT_SECRET**: generate one on your computer with
     `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
     It must be at least 32 characters; the server refuses to start in production otherwise.
   - **CLIENT_URL**: a placeholder for now. You will replace it with your real Vercel address in Step 5.
   - **Do not add `PORT`**. Render sets it automatically.
   - **Leave out the Razorpay keys for now.** Without them, online payment stays hidden on the website.
   - The email (SMTP) values are added in Step 6.
6. Click **Deploy Web Service**. The first build takes 2–4 minutes. Wait for **Live**.
7. Copy your server address from the top of the page, e.g. `https://kashe-api.onrender.com`.
   Open `https://kashe-api.onrender.com/api/health`. You should see `{"success":true,"status":"ok",...}`.

---

## Step 4 – Deploy the website on Vercel

1. First, wake the server by opening its `/api/health` link (so the build can load your products).
2. Sign up at <https://vercel.com/signup> using **GitHub** (choose **Hobby**).
3. **Add New… → Project → Import** `kashe-store`.
4. Settings:
   - **Root Directory → Edit → `client`**
   - Framework Preset: **Next.js** (detected automatically)
5. **Environment Variables**:
   ```
   API_URL=https://kashe-api.onrender.com
   NEXT_PUBLIC_SITE_URL=https://kashe-store.vercel.app
   NEXT_PUBLIC_SHOW_BUY_NOW=false
   ```
   Use your real Render address for `API_URL`, with **no trailing slash**.
6. Click **Deploy** (about 2 minutes).
7. Note your website address under **Domains**, e.g. `https://kashe-store.vercel.app`. If it differs from the value you entered:
   - **Settings → Environment Variables → `NEXT_PUBLIC_SITE_URL`** → set the real address → Save.
   - **Deployments → ⋯ (latest) → Redeploy**.

---

## Step 5 – Connect the server to the website

1. Render → `kashe-api` → **Environment** → set
   `CLIENT_URL=https://kashe-store.vercel.app` (your exact Vercel address, no trailing slash).
2. **Save Changes**. Render redeploys automatically (about 2 minutes).

> Why: for security the server only accepts sign-ins and form submissions coming from this address, and uses it in email links.

---

## Step 6 – Email with Brevo (free)

1. Sign up at <https://www.brevo.com> (free plan).
2. **Settings → Senders, Domains & Dedicated IPs → Senders → Add a sender**:
   name `KASHÉ`, email `kashebykasish@gmail.com`. Click the confirmation link Brevo emails you.
3. **Settings → SMTP & API → SMTP** tab:
   - Note the **Login** (looks like `xxxxxx@smtp-brevo.com`).
   - **Generate a new SMTP key**, name it `kashe-render`, and copy it (shown once).
4. Render → `kashe-api` → **Environment** → add:
   ```
   SMTP_HOST=smtp-relay.brevo.com
   SMTP_PORT=2525
   SMTP_USER=xxxxxx@smtp-brevo.com
   SMTP_PASS=the-brevo-smtp-key
   ```
   Click **Save Changes**.
5. When it is live, sign in to your website's admin → **Dashboard → Integrations → Run checks**. *Email (SMTP)* should be green. Then use **Send a test email**.

> Deliverability: emails sent "from" a @gmail.com address through another service may land in spam. Once you buy a domain (e.g. kashe.in), add it in Brevo, verify it and send from `hello@kashe.in`.
> On your computer you can keep using Gmail in `server/.env`. Only Render needs Brevo.

---

## Step 7 – Keep the server awake (recommended)

On the free plan Render sleeps after ~15 minutes without visitors. While it sleeps, the first visitor waits about a minute and pages may briefly show empty collections.

1. Create a free account at <https://uptimerobot.com>.
2. **Add New Monitor**:
   - Type: **HTTP(s)**
   - URL: `https://kashe-api.onrender.com/api/health`
   - Interval: **5 minutes**
3. Save. It also emails you if the server ever goes down.

Render Free includes 750 hours per month, enough for one service running all month.

---

## Step 8 – Check everything works

Open your Vercel address and check:

- [ ] Home page shows the categories and products, and the gold progress bar appears when changing pages.
- [ ] Shop, a product page, the Blog and an article open.
- [ ] Sign in at `/login` with the admin account; the admin panel opens at `/admin`.
- [ ] **Admin → Dashboard → Integrations**: Email green after Step 6. Razorpay "not set" is expected for now.
- [ ] Contact form sends, and the message appears under **Admin → Messages**.
- [ ] Open `https://YOUR-SITE.vercel.app/api/health`. The `"ip"` shown should be **your own** public IP (compare with <https://api.ipify.org>).
  - If it shows a different address, change `TRUST_PROXY` on Render to `3` and check again. This keeps the login rate limits per visitor instead of shared by everyone.
- [ ] **Admin → Settings → Store status → Checkout open is OFF** while payments are not live.

---

## Updating the website later

Change the code on your computer, then:
```
git add -A
git commit -m "Describe the change"
git push
```
Vercel and Render rebuild and publish automatically within a few minutes.

Content (products, prices, blog, settings) is managed in the admin panel and needs no deployment.

---

## Later: custom domain and payments

**Custom domain (e.g. kashe.in)**
1. Vercel → Project → **Settings → Domains → Add** `kashe.in` and follow the DNS instructions from your domain registrar.
2. Vercel: set `NEXT_PUBLIC_SITE_URL=https://kashe.in` → Redeploy.
3. Render: set `CLIENT_URL=https://kashe.in,https://kashe-store.vercel.app` (both, comma separated) → Save.

**Turning on payments** (full guide: `docs/INTEGRATIONS.md`)
1. Upgrade Vercel to **Pro** before you start selling.
2. Render: add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (live keys after Razorpay KYC).
3. Razorpay Dashboard → **Webhooks**: URL `https://kashe-api.onrender.com/api/payments/webhook`, then add the same secret as `RAZORPAY_WEBHOOK_SECRET` on Render.
4. Vercel: `NEXT_PUBLIC_SHOW_BUY_NOW=true` → Redeploy.
5. Admin → Settings → **Checkout open** → ON.
6. Consider Render's paid Starter instance so the server never sleeps during checkout.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Render build fails with `npm ci` | Make sure `server/package-lock.json` was pushed to GitHub. |
| Render logs: `JWT_SECRET must be set to at least 32 characters` | Generate a longer secret (Step 3.5). |
| Render logs: `querySrv` / `ServerSelectionError` | Atlas **Network Access** must include `0.0.0.0/0`, and the password in `MONGODB_URI` must be the new one. |
| Website shows no products | The server was asleep or `API_URL` is wrong. Open `/api/health` on Render, then reload. Check `API_URL` has no trailing slash. |
| Sign-in or forms fail with "Origin not allowed" | `CLIENT_URL` on Render must exactly match the address in your browser (https, no trailing slash). |
| Email check says "Connection timeout" | You are using port 465/587 on Render. Use Brevo with `SMTP_PORT=2525`. |
| Changes don't appear | Check the latest deployment in Vercel/Render finished. Store pages refresh content within ~60 seconds. |
