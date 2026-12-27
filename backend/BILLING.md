# Consumer memberships

The public route is /#subscription. Manage plans under /manage after admin authentication. Amounts are stored in tetri. The admin editor accepts GEL. Disabling a plan or closing enrollment excludes it from new checkouts. Existing individual agreements keep their original terms. There is no business billing. Trials apply to every new enrollment, including re-enrollment after cancellation. Review this policy before launch.

## Prepare a separate sandbox

Use a separate test database and Quickpay test brand. Never switch a database containing real subscriptions between test and live. Configure these secrets on the server only.

- BILLING_MODE = test or live. Leave unset to block enrollment and processing.
- QUICKPAY_API_KEY = matching brand key
- QUICKPAY_GATEWAY = enabled card gateway ending in _subscriptions such as tbc_card_subscriptions, supporting tokenize_only. Exclude PayPal.
- QUICKPAY_WEBHOOK_SECRET = signing secret for the brand
- BILLING_TOKEN_KEY = 32 random bytes encoded as 64 hex digits. Back up securely. Changing it requires migrating saved tokens.
- BILLING_RUN_SECRET = independent random secret of at least 32 characters

Register https://wamoapp.onrender.com/api/billing/webhook in the brand dashboard. Update the site constant and callback URLs together if using a staging domain. Enable Georgian checkout. Confirm zero-value checkout, signed payment.paid with subscription_token, subsequent payments/charge and notifications with the provider. Never substitute a nominal purchase for card enrollment. Quickpay documentation https://quickpay.ge/en/docs

## Scheduling and operations

An in-process timer checks due payments every minute while the service is running. Sleeping or restarting services can delay it. Before accepting customers, arrange a monitored external scheduler or an always-on service. A scheduler may POST /api/billing/run over HTTPS with Authorization set to Bearer followed by a space and BILLING_RUN_SECRET. Never put secrets in URLs. Keep to the provider rate limit. Monitor delays, failed responses and the log message Billing reconciliation required.

A signed enrollment starts the trial. The saved date is the scheduled due time in Tbilisi. Monthly periods are anchored to the first due day, clamped to month end. An atomic claim starts a payment. Cancellation stops subsequent renewals and drops the token. A charge already submitted can still settle. No automated retry on a declined charge. Uncertain charge requests without a payment UUID stay in processing. Reconcile against Quickpay by attempt ID and timestamp before any operator action. Never reset or resubmit an uncertain charge. Check provider records for missing enrollment webhooks and refund requests. Validate reminders, cancellation, actual bank settlement, renewal consent and mobile distribution requirements before production.

Run node backend/billing.test.cjs against local PostgreSQL. Tests use simulated gateway responses.
