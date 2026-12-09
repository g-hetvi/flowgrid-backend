# FlowGrid backend

A backend-only university-project implementation of the provided FlowGrid API proposal. **73 application endpoints** (6 public/common authentication endpoints, 33 courier-company endpoints, 34 platform-admin endpoints), plus health and development API documentation. The existing React UI remains a separate teammate's responsibility. The admin backend serves a separate role-protected admin panel; `/docs` is an interactive API console, and `/admin/` is a local admin testing console; neither replaces the teammate's React UI.

## 1. Architecture

```text
Courier React UI      Platform Admin React UI
          \                /
            HTTP REST / Bearer session
                       |
                Express API (8080)
      auth | companies | parcels | capacities
          matching | handovers | tracking | admin
                       |
           MongoDB replica set (persistent)
                       |
           Matching jobs / durable outbox
                       |
                 RabbitMQ queue
                       |
              Matching worker process
          results / job status / heartbeat -> MongoDB
```

**Stack assumption:** Node.js 22+, Express 5, MongoDB 7 with the Node driver 6, RabbitMQ 4, JavaScript ES modules. This is a separate backend repository/folder; it does not depend on Vite. The local machine needs Node.js 22 or newer. Confirm the stack and data contract with your team before integrating.

## 2. Run locally — Windows, no Docker

This edition contains no Docker configuration and does not require containers. Install the following on Windows first:

- Node.js 22 or newer: https://nodejs.org/en/download/ — restart VS Code after installation.
- MongoDB Community Server 7 or a compatible version: https://www.mongodb.com/try/download/community — ensure `mongod.exe` is on PATH. If the installer offers to start MongoDB as a Windows service, you can leave that option unchecked to use this project's separate local data directory. MongoDB Shell is optional with the included launcher.
- Compatible Erlang/OTP and RabbitMQ Server: follow https://www.rabbitmq.com/docs/install-windows. Start the RabbitMQ Windows service and enable its management plugin as instructed below.

### A. One-time project setup

Extract the ZIP, open **flowgrid-backend-native** in VS Code, and open PowerShell in that folder (where `package.json` lives). Keep this separate from React.

```powershell
node -v
npm -v
npm install
npm run setup:local
notepad .env
```

The setup command generates random local `ADMIN_PASSWORD` and `RABBIT_PASSWORD`, writes `.env`, and preserves an existing `.env`. Keep this file private and never commit it. The default email is `admin@flowgrid.example`. The RabbitMQ credentials in `RABBIT_USER`, `RABBIT_PASSWORD`, `RABBIT_URL` must match the broker account. The default CORS configuration allows local frontend origins and the development admin console. If using a different browser origin, add it to `CORS_ORIGINS`. If MongoDB's executable is not on PATH, set `MONGOD_PATH` in `.env` to the actual absolute executable path, e.g. `MONGOD_PATH="C:/Program Files/MongoDB/Server/7.0/bin/mongod.exe"` (change the version/path to match your installation).

### B. Start MongoDB (Terminal 1)

```powershell
npm run mongo:local
```

The launcher starts `mongod` on loopback port 27017 using `.local-data/mongo` and automatically initializes the single-node `rs0` replica set. Keep this terminal open until finished. Wait for `FLOWGRID MONGODB READY`. If port 27017 is already in use, do not start a second MongoDB. For an existing development-only MongoDB Windows service, stop it from Services or an elevated PowerShell (`Stop-Service MongoDB`, only if that is the service name and you know it is safe to stop), then retry. Alternatively use an existing replica set and configure `MONGO_URL` in `.env`; a standalone MongoDB instance cannot execute the transactions used by handover acceptance.

### C. Configure RabbitMQ (one time)

Open the **RabbitMQ Command Prompt (sbin dir)** as administrator. Run these commands separately; replace `YOUR_RABBIT_PASSWORD` with the actual `RABBIT_PASSWORD` from your `.env` (the generated password has no shell-special characters). If the service is already running, continue to the plugin step.

```bat
rabbitmq-service.bat start
rabbitmq-plugins.bat enable rabbitmq_management
rabbitmqctl.bat add_user flowgrid YOUR_RABBIT_PASSWORD
rabbitmqctl.bat set_permissions -p / flowgrid ".*" ".*" ".*"
rabbitmqctl.bat set_user_tags flowgrid administrator
```

If `flowgrid` already exists, do not delete the account. If it is your own local development account, use `rabbitmqctl.bat change_password flowgrid YOUR_RABBIT_PASSWORD` to align credentials, or change all related `.env` values to match your existing account. Check `http://localhost:15672` using the broker account (not the FlowGrid admin account). The management UI and AMQP service must be running; restrict local development services to your machine, and never expose them to the public internet. If using managed RabbitMQ instead, configure the AMQP and management URLs, account permissions and `/` virtual host as expected by this implementation. Do not run these local commands against a shared or production broker.

### D. Start the backend (Terminal 2)

From the same project folder:

```powershell
npm run start:local
```

The launcher checks the database, confirms the message queue and management API are reachable, seeds your admin account, and runs the Express API and matching worker together. The seed script is idempotent and does not reset an existing admin password. Keep this terminal open. Wait for `FlowGrid API on port 8080` and `FlowGrid matching worker ready`.

Open these browser addresses:

- **http://localhost:8080/admin/** — local admin console with live API data. Use the `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Eight sections cover the 34 admin API definitions, including approval, role/status updates, parcel and handover oversight, network, reporting and job monitoring. No simulated data is built into the console.
- http://localhost:8080/docs — interactive Swagger console for all 73 APIs, including the courier workflows. Expand `POST /api/auth/login`, choose **Try it out**, enter credentials, execute, copy `accessToken` and use **Authorize** (paste the raw token). Register companies, approve them using the admin account, then log in as each company for company-side endpoints.
- http://localhost:8080/health — database health check.
- http://localhost:8080/openapi.json — OpenAPI definition.
- http://localhost:15672 — RabbitMQ management UI.

The local admin console is a development/testing tool served by Express, not the teammate's React deliverable. The access token stays in memory; reload requires sign-in. Admin API authorization remains on the server. It is not served in production mode. Some admin records will be empty until companies and parcels have been created.

### E. Everyday startup and shutdown

Once installed and configured: start the RabbitMQ Windows service if needed, run `npm run mongo:local` in Terminal 1, then `npm run start:local` in Terminal 2. Stop the API and worker with Ctrl+C in Terminal 2; then stop MongoDB with Ctrl+C in Terminal 1. Data in `.local-data/mongo` persists. Do not delete the data directory unless you intentionally want to reset the local demo. Existing services/managed instances can replace the included MongoDB launcher.

For debugging, the equivalent separate commands (after MongoDB and RabbitMQ are ready) are `npm run seed:admin`, `npm run dev`, and in a second backend terminal, `npm run worker`. Do not run `start:local` and `dev` simultaneously on the same port.

### F. Troubleshooting

| Problem | Fix |
|---|---|
| `node` not recognized or version 20 | Install Node.js 22+ and reopen the terminal. |
| `mongod` not recognized | Add the MongoDB bin folder to PATH or set `MONGOD_PATH` in `.env`. |
| Port 27017 in use | Use the existing replica set or safely stop the conflicting local service. |
| Database not a writable primary | Wait for the replica set initializer, then retry. |
| RabbitMQ connection refused | Start the RabbitMQ Windows service; check port 5672 and credentials. |
| RabbitMQ management HTTP 401/403 | Enable the management plugin and grant the local broker account appropriate permissions/tags. |
| `EADDRINUSE` port 8080 | Stop the old API process or select another `PORT` and adjust frontend base URL. |
| Login rejected | Check the actual seeded account. Changing `.env` after the first seed does not change its password. |

## 3. API groups and permissions

| Group | Count | Access |
|---|---:|---|
| Authentication | 6 | Public or authenticated |
| Company dashboard | 3 | Company |
| Company profile | 3 | Company |
| Parcel management | 6 | Company |
| Capacity management | 6 | Company |
| Courier matching | 4 | Company |
| Handover | 7 | Company |
| Tracking | 4 | Company |
| Admin dashboard | 4 | Admin |
| Admin company/partner management | 5 | Admin |
| Admin parcel monitoring | 3 | Admin |
| Admin handover monitoring | 3 | Admin |
| Admin network | 4 | Admin |
| Admin user management | 4 | Admin |
| Admin analytics/reports | 5 | Admin |
| Admin system monitoring | 6 | Admin |
| **Total** | **73** | |

See `API-ENDPOINTS.md` for every method and path; `endpoint-manifest.json` is the same inventory for tooling. `FlowGrid.postman_collection.json` includes all 73 requests with example bodies and configurable IDs. Swagger exposes request schemas and can execute real requests against the running server. Response shapes are described in `FRONTEND-INTEGRATION.md`; OpenAPI response schemas are generic rather than exhaustive.

- Public registration creates a `COMPANY` user and a `PENDING` company. Only a platform admin can approve it. Registration cannot create an administrator.
- Approved company users manage their own parcels, assigned parcels (carrier access), their own capacity and requests they participate in. They can discover eligible partners through available capacity or matching. Company IDs come from the authenticated session, not the browser.
- Only the receiving courier accepts/rejects a request; the platform admin can monitor but not decide handovers. Capacity acceptance reserves one parcel slot and weight in a transaction; conflicting acceptance receives HTTP 409. A parcel can have only one outstanding handover at a time. No multi-parcel booking in this version.
- Admins manage company approvals/activation, user roles/status and platform monitoring. Admin login does not grant the company-scoped APIs. Admins cannot change their own role or disable their own account through the API.
- Session tokens are random, revocable bearer tokens (hash stored in DB, expiry checked on every request). The given API list has no refresh endpoint, so logout revokes the active session and expiry requires login again. **This is not a JWT/refresh-token scheme.** Passwords are salted and hashed using Node's scrypt.

## 4. Core workflow

1. Register two companies, approve them in admin, and log in separately.
2. Company B publishes future capacity: origin, destination, vehicle, total parcel slots, weight allowance, maximum parcel size and start/end timestamps.
3. Company A creates a parcel with the same route, size, weight and deadline after the capacity's end time.
4. A calls `POST /api/matching/search` with the parcel UUID. The server returns a job ID and HTTP 202. The worker consumes the durable RabbitMQ matching job; A polls `GET /api/matching/{id}` until `COMPLETED` or `FAILED`.
5. A chooses a `capacityId` from results and calls `POST /api/matching/{id}/request`. Alternatively use `POST /api/handovers` directly with a compatible parcel/capacity pair.
6. B sees it in `/api/handovers/incoming`. B accepts it; capacity goes down, request becomes `ACCEPTED`, parcel becomes `ASSIGNED`, and the carrier becomes B. A sees the outgoing result. If B rejects, parcel returns to `MATCHING` and capacity stays unchanged.
7. B uses the status endpoint to move `ASSIGNED -> IN_TRANSIT -> DELIVERED`; B may record manual location/events. The sender and carrier can view history.

Matching uses normalized exact origin/destination labels, capacity start/end time, size, weight and slot availability. Score is a deterministic ranking based on deadline slack and spare slots, **not an AI probability**. Candidate results are revalidated when a request is made and accepted. Queue jobs have persistent records, publisher confirmations, manual acknowledgements, retry attempts and a worker lease/heartbeat. The worker runs the outbox dispatcher as well as the consumer. Queue health comes from RabbitMQ's management API; jobs and workers are backed by MongoDB, not sample counts.

## 5. Data model

| Collection | Main data |
|---|---|
| users | email, passwordHash, role, companyId, active |
| companies | name, contactPerson, address, phone, approval status |
| sessions | token digest as ID, userId, expiry (TTL) |
| resets | token digest as ID, userId, expiry (TTL) |
| parcels | ownerCompanyId, assignedCompanyId, trackingNumber, origin/destination, size, weight, deadline, status |
| capacities | companyId, route, time window, total/available slots and weight, max size, vehicle |
| handovers | parcelId, capacityId, sender/receiver IDs, decision status |
| events | parcelId, status, timestamp, manual location/message |
| activities | companyId, type, message, reference ID |
| jobs | companyId, parcelId, type, queue/dispatch state, results, retry attempt, lease |
| workers | worker ID, type, heartbeat, status |

IDs are UUID strings; response JSON converts `_id` into `id`. MongoDB creates supporting indexes automatically. Hubs/zones are derived from route labels; no geocoding or physical hub directory is included.

## 6. Tests and verification

```bash
npm test
```

The included dependency-free tests verify matching rules, state transitions, scopes, CSV injection protection, endpoint counts and admin route registration. All 9 dependency-free tests passed, and all JavaScript files passed `node --check`. The local admin console also passed a browser smoke test using mock API responses. See `VERIFICATION.md` for the precise test scope. The complete MongoDB/RabbitMQ/API stack and native Windows launchers have not been tested end-to-end in the authoring environment.

Once your API, worker and seeded administrator are running, run the supplied integration smoke test (it creates three test companies and associated parcels, capacity and handovers; use a disposable database):

```bash
npm run test:integration
```

With `.env` configured, the test covers login/approval, cross-company access, role isolation, real queued matching, acceptance/rejection, prevention of double booking, tracking, reporting and logout. It is not a full test of every endpoint. Generate a static OpenAPI spec with `npm run docs:generate` if needed.

## 7. Project limitations / production hardening

This is a development-ready starting implementation, not a production-certified backend. Important decisions and omissions:

- The local MongoDB launcher has no authentication and binds only to the loopback interface; use authenticated, encrypted managed/replicated MongoDB in deployment. Do not expose the local broker or database to the public internet. Use HTTPS/TLS, managed secrets, unique credentials and least-privilege infrastructure accounts. Swagger and the local admin console are disabled when `NODE_ENV=production`.
- SMTP settings are optional locally: with `DEV_LOG_RESET_LINK=true` the reset link is printed to the API log. Configure SMTP and a valid `RESET_URL` in deployed environments; never log reset tokens in production. No email delivery is assumed until configured.
- The included plain JavaScript admin testing console is not the final React UI (your teammate owns React); no live GPS, no payment processing, no geocoding, no polygon/radius matching, no multi-stop routing, no refresh endpoint, no automatic parcel status via GPS, no multi-parcel handover, and no separate partner creation by company users. Admin company management uses registration + approval.
- Date windows and weights use ISO UTC timestamps and kg. Price is optional EUR metadata, not a billing service. Capacity is a reservation per trip, not a reusable inventory slot released after delivery. Removing/updating booked capacity is deliberately blocked. Real-world cancellation after assignment, reservation release, and rerouting require an agreed policy.
- Reports export at most 10,000 rows; company analytics lists at most 100 companies; matching returns at most 100 results. Exact route matching and aggregate analytics suit small demonstrations. Large-scale performance, full audit retention, worker recovery under broker-volume loss, rate limits across multiple instances, and concurrent admin deactivation edge cases need additional testing and hardening.
- Before merging: agree the backend technology, IDs, field names, statuses, token storage policy and API base URL with all teammates; run HTTP tests and add regression tests for all 73 endpoints.

## 8. Reference documentation

- Express 5: https://expressjs.com/en/5x/api/
- MongoDB Node driver transactions: https://www.mongodb.com/docs/drivers/node/v6.x/crud/transactions/
- RabbitMQ publisher confirms and consumer acknowledgements: https://www.rabbitmq.com/docs/confirms
