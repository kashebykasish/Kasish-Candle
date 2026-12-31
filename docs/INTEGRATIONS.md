# KASHÉ – Email & Payment setup

All secrets go in `server/.env` (never commit this file). After editing it, the server restarts automatically in development (`npm run dev`); in production, redeploy or restart the service.

Check everything from **Admin → Dashboard → Integrations → Run checks**.

---

## 1. Email (Gmail SMTP)

The store sends from **kashebykasish@gmail.com**. Gmail requires an *App Password*, not your normal password.

1. Sign in to Google with kashebykasish@gmail.com.
2. Turn on **2-Step Verification**: <https://myaccount.google.com/signinoptions/two-step-verification>
3. Create an App Password: <https://myaccount.google.com/apppasswords>
   - App name: `KASHE store`
   - Google shows a 16-character password like `abcd efgh ijkl mnop`.
4. Put it in `server/.env` (spaces can be removed):
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=kashebykasish@gmail.com
   SMTP_PASS=abcdefghijklmnop
   EMAIL_FROM="KASHÉ <kashebykasish@gmail.com>"
   ADMIN_NOTIFY_EMAIL=kashebykasish@gmail.com
   ```
5. The server log should show `SMTP: connected`. In **Admin → Dashboard → Integrations**, press **Send** under "Send a test email".

**Emails the store sends**

| To customer | To you (ADMIN_NOTIFY_EMAIL) |
|---|---|
| Welcome, email verification, password reset | New order |
| Order received (COD) / payment confirmed (online) | Low stock |
| Shipped, delivered, cancelled, refund | New customer, contact form enquiry |

**Limits:** a personal Gmail account sends about 500 emails/day. If you outgrow that, switch to a transactional provider (Zoho ZeptoMail, Brevo, Amazon SES) by changing only the `SMTP_*` values.

**Troubleshooting**
- *"Gmail rejected the login"*: the App Password is wrong or 2-Step Verification is off. Create a new App Password.
- *Emails land in spam*: normal at first for a new sender. Once you have a domain, use a domain email with SPF/DKIM.

---

## 2. Payments (Razorpay)

### a) Test mode first (no real money)
1. Create an account at <https://dashboard.razorpay.com/signup>.
2. Switch the dashboard to **Test Mode** (toggle at the top).
3. **Account & Settings → API Keys → Generate Key**. Copy the **Key ID** (`rzp_test_…`) and **Key Secret** (shown once).
4. Add to `server/.env`:
   ```
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
   ```
5. Server log shows `Razorpay: keys valid (test mode)`.
6. In **Admin → Settings → Shipping & payments**, make sure **Online payment (Razorpay)** is on. Open checkout from **Store status** when you are ready.
7. Place a test order. Test details from Razorpay: <https://razorpay.com/docs/payments/payments/test-card-details/>
   - UPI: use `success@razorpay` to simulate success, `failure@razorpay` to simulate failure.
   - Cards: use the test card numbers on that page with any future expiry and any CVV.

### b) Webhook (required for production)
The webhook confirms payments even if the customer closes the browser right after paying.

1. Your server must be reachable on the internet (after deployment), e.g. `https://api.kashe.in`.
2. Razorpay Dashboard → **Account & Settings → Webhooks → Add New Webhook**
   - **URL:** `https://<your-server-domain>/api/payments/webhook`
   - **Secret:** a long random string, generated with
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - **Active events:** `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`
3. Add the same secret to `server/.env`:
   ```
   RAZORPAY_WEBHOOK_SECRET=the-same-random-string
   ```
4. Test-mode and live-mode webhooks are configured separately in Razorpay. Add the webhook in both.

*Testing webhooks locally (optional):* expose port 5000 with a tunnel such as `ngrok http 5000` and use the tunnel URL.

### c) Going live
1. Complete Razorpay **KYC / account activation**.
2. Switch the dashboard to **Live Mode** and generate **live** keys (`rzp_live_…`).
3. Replace the test keys in the production environment, create the live-mode webhook, and restart.
4. The admin Integrations panel shows **LIVE mode (real money)**.
5. Place one small real order, then refund it from **Admin → Orders → order → Issue refund**.

### How payments are protected
- Prices and totals are calculated on the server. The browser cannot change them.
- A payment counts only when **both** checks pass: the Razorpay **signature is valid** (HMAC with your key secret), **and** the Razorpay API confirms the payment is **captured for the exact order amount**. Authorized payments are captured automatically.
- Webhooks are accepted only with a valid `X-Razorpay-Signature`.
- Duplicate events (browser + webhook) are harmless. An order changes to "paid" only once.
- Unpaid online orders hold stock for 30 minutes. Before releasing them, the server asks Razorpay whether a payment went through, so a paid order is never cancelled.
- Cancelling a paid online order from the admin refunds it through Razorpay automatically. Partial refunds are supported.

---

## 3. Cash on Delivery
No credentials needed. Turn it on in **Admin → Settings → Shipping & payments**, optionally with a COD fee. Orders are marked paid when you set their status to **Delivered**.

---

## Checklist before opening checkout
- [ ] Integrations panel: Email ✓, Razorpay ✓ (live), Webhook ✓
- [ ] Every product you sell has a price (0 = "Price coming soon", not purchasable)
- [ ] Shipping charges and free-shipping threshold set
- [ ] Shipping, Return & Refund, Privacy and Terms pages published
- [ ] One real order placed and refunded successfully
- [ ] **Store status → Checkout open** turned on
