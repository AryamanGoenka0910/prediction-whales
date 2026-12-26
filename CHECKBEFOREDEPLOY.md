# Check before deploy

A reusable checklist: copy this file into any project. It says nothing about one app, so keep results out of the master copy.

**How to use it.** Paste this to your coding assistant:

> Go through CHECKBEFOREDEPLOY.md. For every item say pass, fail or doesn't apply, and how you can tell from the code,
> config or a test. Report on everything first. Fix only what I approve, one at a time, and run the project's checks after
> each. Don't install anything, change keys or touch production without asking. If an item depends on a dashboard setting,
> tell me the exact setting and I'll check it.

Then tick what passes and write "n/a" beside what doesn't apply.

## 1. Spending

- [ ] **Caps.** Hosting and every pay-per-use service (AI, email, texts, maps, database) has a spending limit or a fixed price
- [ ] **Billing alerts** go to an inbox someone reads. An alert only warns; it doesn't stop charges

## 2. Rate limits and bots

- [ ] **Sign-in, sign-up, codes and password reset** are limited per IP address and per account, however the tries are sent (one GraphQL request can hold hundreds). A 6-digit code stops working after a few wrong tries
- [ ] **Costly actions** (AI calls, emails, uploads, exports) are limited per user
- [ ] **Bot check** (Turnstile, reCAPTCHA) is on public forms, sign-up as well as sign-in, and the server verifies it
- [ ] **Spoofed IP address.** `X-Forwarded-For` can be faked. Trust only the real number of proxies, or the host's own header
- [ ] **Sign-up spikes.** You get an alert when sign-ups suddenly jump

## 3. Paywall and payments

- [ ] **The server decides who paid,** on every paid page, API route and action, and never sends paid content to anyone else. Test it: set `isPro = true` in the browser, hide the paywall with inspect element, call the API directly
- [ ] **Trials can't be restarted.** They are recorded on the server, use the server's clock, and `name+1@gmail.com` or reinstalling the app doesn't start a new one
- [ ] **Access ends** after a refund, a chargeback or the end of a cancelled plan, even if a webhook was missed
- [ ] **Payments are confirmed with the provider** (Stripe, Apple, Google), never by the browser. Old receipts are refused, and each belongs to one account
- [ ] **Webhooks** check the signature, and the same event arriving twice changes nothing
- [ ] **Prices and quantities** are worked out on the server. A changed price, another country's price, -1 items or a total below zero is refused
- [ ] **Promo codes and credits** expire, have a maximum number of uses, and count once even with 100 requests at the same moment
- [ ] **Shared logins.** Devices per account are limited, or you have chosen to allow sharing
- [ ] **Fraud checks** are on at your payment provider (Stripe Radar or similar)

## 4. Sign-in and accounts

- [ ] **Email is confirmed** before the account is used, with a code or a link
- [ ] **Password rules.** At least 8 characters, and leaked passwords are refused, both checked on the server
- [ ] **Password hashing.** Stored only as bcrypt or Argon2 hashes. With bcrypt, only the password is hashed, and it is capped at 72 bytes, not characters
- [ ] **Password reset** needs access to the email; a browser left signed in is not enough. Links and codes expire within an hour and work once
- [ ] **Redirects** after sign-in only go to your own domain, in the code and in the sign-in provider's allowed list
- [ ] **Auto log out.** Sessions end after a set number of days
- [ ] **Unicode names.** Usernames and emails are normalized once at sign-up, and only that form is stored and compared
- [ ] **Deleting an account** stops its billing and deletes its data everywhere, including other services
- [ ] **If you have Google, Microsoft or other social sign-in (nOAuth):** users are matched on the provider's fixed ID, never the email; no merging on an unverified email
- [ ] **If you have SAML:** libraries are current (ruby-saml 1.17.0+, omniauth-saml 2.2.1+)
- [ ] **If you check authenticator codes (TOTP) yourself:** a code is refused once it has been used
- [ ] **If you check JWTs yourself:** the allowed algorithm is fixed in the verify call, never taken from the token

## 5. Who can see and change what

- [ ] **Every private page, route and action** checks sign-in, ownership and role on the server. Test it: change an ID in the address, and open `/admin` as a normal user. Hard-to-guess IDs help, but don't replace the check
- [ ] **Roles can't be chosen.** Sending `"role": "admin"` at sign-up or in a profile update is ignored; only listed fields are saved
- [ ] **RLS** (row level security) is on for every table the browser can reach, and tested: signed out sees nothing private, user A can't read or change user B's rows
- [ ] **Views and functions.** Postgres views in an exposed schema use `security_invoker = true`, and the public can't call functions with raised rights
- [ ] **Storage buckets** are private unless the files are meant to be public, and users open only their own files

## 6. Secrets and encryption

- [ ] **No secrets** in the code, git history (including an old `.env`), logs or browser bundle (`NEXT_PUBLIC_`, `VITE_` and similar are public)
- [ ] **Environment variables** are all set. Live keys are only on the live site, test keys everywhere else, and the app stops with a clear error if one is missing
- [ ] **API keys are limited** to your domain or app ID where possible, and to only the services they need
- [ ] **List of every key:** what it is for and where it lives (never the key itself), so you can replace one fast
- [ ] **Random tokens** come from `crypto`, never `Math.random()`
- [ ] **Comparing secrets** uses a constant-time compare, never `===`
- [ ] **If you encrypt anything yourself:** use AES-GCM, not CBC, with one generic error when it fails (padding oracle)

## 7. User input

- [ ] **Length caps** on every text field, checked first. No regex is slow on long input (ReDoS): test each with 100,000 characters
- [ ] **SQL** uses parameters, never text joined together
- [ ] **HTML (XSS)** from users is escaped or cleaned everywhere it shows, including usernames. Test with `<script>alert(1)</script>`
- [ ] **Templates.** User input goes in as data, never as part of the template
- [ ] **Prototype pollution.** Request bodies are validated, not merged into objects; `__proto__`, `constructor` and `prototype` are refused
- [ ] **If you take uploads:** they are limited by size and by what the file really is, not its name (`selfie.jpg.php`), and served from another domain or as downloads
- [ ] **If you read XML, SVG or office files:** the parser has external entities and DTDs off (XXE)
- [ ] **If you use AI (prompt injection):** assume it can be talked into anything. It can't issue refunds, read other users' data or take other risky actions without a check in your code

## 8. Servers and caching

- [ ] **HTTPS** everywhere, with security headers set (HSTS, Content-Security-Policy, nosniff, no framing)
- [ ] **CORS.** Only your own domain is allowed, never `*` with sign-in cookies. It only stops other websites' pages, so the API still needs its own sign-in check
- [ ] **Cache poisoning.** Pages aren't built from headers like `X-Forwarded-Host`; private pages are never cached by a CDN
- [ ] **Debug mode is off** on the live site: no debug pages, test logins or "unlock everything" switches
- [ ] **Exposed files.** `/.env`, `/.git/config`, backups, database files and source maps can't be opened from the web
- [ ] **If you run your own proxy:** it is patched for HTTP/2 Rapid Reset (CVE-2023-44487), refuses requests with both `Content-Length` and `Transfer-Encoding`, and the app's port isn't open to the internet
- [ ] **If you use WebSockets:** the connection checks the `Origin` header and a token

## 9. Nothing triggers itself

- [ ] **Database triggers and webhooks** don't cause the event they listen for, or they stop after one round
- [ ] **Timers, jobs and page refreshes** (`useEffect`) can't overlap or run forever, and retries have a limit
- [ ] **Outside calls** give up after a set time

## 10. Emails, texts and consent

- [ ] **Terms and privacy** are agreed to at sign-up, and the date and version are saved
- [ ] **Marketing email** has its own opt-in, an unsubscribe link and a postal address
- [ ] **Marketing texts** need written consent first, and STOP works
- [ ] **Email sender.** Your own domain, with SPF, DKIM and DMARC set

## 11. Keyboard and alt text

- [ ] **Keyboard.** Every page works with Tab, Enter, Space and arrow keys, focus is always visible, and nothing is shown only on mouse hover
- [ ] **Alt text.** Every image has it, or `alt=""` when the text beside it says the same
- [ ] **Scan.** axe or Lighthouse is clean at 1280px and 375px, signed out and signed in
- [ ] **Screen reader.** Listened to the main pages once (Mac: Cmd + F5)

## 12. Code, team and domain

- [ ] **Secret scanning** is on in the repo, and blocks a push that contains a key
- [ ] **Main branch is protected.** No force pushes, and checks must pass before merging
- [ ] **Packages** have no known serious holes (`npm audit` or similar), and alerts are on for new ones (Dependabot)
- [ ] **Team access.** Everyone has their own login with two-step sign-in. When somebody leaves, remove their access that day and replace any keys they had
- [ ] **Registrar lock** is on for the domain, with auto-renew

## 13. Ready to launch

- [ ] **Checks pass:** types, lint and tests
- [ ] **Real run.** Signed up, paid and cancelled once on the live site
- [ ] **Error screens.** Every failure (not found, server error, offline, empty) shows a helpful page, never a stack trace
- [ ] **Indexes** are on the columns your busiest queries search and sort by
- [ ] **Logs and alerts.** Errors are logged without private data, and you get an alert for failures and downtime
- [ ] **Backups** run, and one has been restored as a test
- [ ] **Rollback.** You can go back to the last version in minutes, and have tried it. Database changes still work with the old version
- [ ] **Penetration test.** A person or tool has attacked a test copy of the app (only one you own), and serious findings are fixed and retested
