# SlotFlow n8n integration

These are **starter workflow blueprints** for n8n. They have not been activated with actual Gmail credentials in this environment.

## Setup

1. In n8n, choose **Import from File** and import `01_booking_and_reminder.json` and `02_cancellation_offer.json`.
2. Open each Gmail node and select a Gmail OAuth credential you own (a test mailbox is recommended).
3. Review sender addresses, timestamps and message text. The examples show ISO **UTC** timestamps; format these to `Europe/Istanbul` before presenting to real users.
4. **Add Header Auth or another authentication check** on both webhook nodes, matching the `N8N_WEBHOOK_SECRET` header `x-slotflow-secret`, before activation. A public unauthenticated webhook is not suitable for production.
5. Activate the workflows and copy their **production webhook URLs** (not the temporary Test URL) into `N8N_BOOKING_WEBHOOK_URL` and `N8N_OFFER_WEBHOOK_URL` on the app's Vercel project.
6. Make an appointment using disposable test email addresses and confirm a message arrives. For Workflow 2, join the waitlist, cancel the matching appointment and check the email offer.
7. For a reminder created less than 24 hours before the appointment, the `Wait` node may run immediately; customize the timing rule before real usage.

## IMPORTANT

The app stores bookings in the database **before** trying the n8n webhook. If delivery fails, the booking still exists and the public page states that notifications are not configured. Later add retrying via an outbox table for production reliability. Offers expire after 15 minutes even if no message was delivered.

The matching engine in SlotFlow is **rule-based**, not AI predictive matching. AI is only an optional development/research aid for this project.

No real Gmail, n8n, Supabase or customer account is included with these files.
