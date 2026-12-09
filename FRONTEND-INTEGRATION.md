# Frontend teammate handoff

The existing FlowGrid React prototype uses browser state and demo data. Do not copy backend files into `src/`. Start this backend independently and connect the existing UI to the API base URL. All URLs below use http://localhost:8080. Send `Authorization: Bearer <accessToken>` on protected requests.

## Roles and recommended screens

| Frontend screen | Backend endpoints | Notes |
|---|---|---|
| Login / registration | `/api/auth/login`, `/api/auth/register`, `/api/auth/me`, `/api/auth/logout` | Redirect by `user.role`: ADMIN or COMPANY. Pending companies cannot log in until approved. |
| Forgot/reset password | `/api/auth/forgot-password`, `/api/auth/reset-password` | Reset page reads token from URL and sends it with password. |
| Company dashboard | `/api/dashboard`, `/api/dashboard/recent-activities`, `/api/dashboard/parcel-statistics` | Use real returned statistics instead of hardcoded metrics. |
| Company profile | `/api/companies/me`, `/api/companies/me/password` | Own details and password change. |
| Parcels | `/api/parcels`, `/api/parcels/{id}`, `/api/parcels/{id}/cancel`, `/api/parcels/{id}/history` | Create/list/edit/cancel; server controls status. |
| Capacity | `/api/capacities`, `/api/capacities/{id}`, `/api/capacities/available` | Own capacity management; browse eligible other companies. |
| Courier matching | `/api/matching/search`, `/api/matching/{id}`, `/api/matching/{id}/partners`, `/api/matching/{id}/request` | Poll job status; send request using selected capacity ID. |
| Handover & tracking | `/api/handovers/incoming`, `/api/handovers/outgoing`, `/api/handovers/{id}/accept`, `/api/handovers/{id}/reject`, `/api/handovers/history`, `/api/tracking/{parcelId}` | Accept/reject only on incoming pending items. Tracking uses parcel UUID. |
| Admin Dashboard | `/api/admin/dashboard` and subpaths | Platform-wide stats. |
| Admin Partner & User Management | `/api/admin/companies`, `/api/admin/users` and subpaths | Approve/reject companies and manage users. No normal-user Add Partner. |
| Admin Parcel & Handover detail | `/api/admin/parcels`, `/api/admin/handovers` and subpaths | Read-only monitoring. |
| Admin Network Overview | `/api/admin/network/*` | Address and derived zone/hub labels, not GPS coordinates. |
| Admin Monitoring & Analytics | `/api/admin/monitoring/*`, `/api/admin/analytics/*`, `/api/admin/reports/export` | Queue and worker health, real job statuses, CSV export. |

Your existing **Partners** page should become an eligible partner discovery/matching screen in the company UI. Move Add Partner/approval/activation into company registration and the admin UI. The current simulated Accept/Reject button on every request must be replaced with a receiver-only action on incoming pending requests. Do not permit a company to set its own role or company ID. React route guards improve UX, but the API enforces access control.

## Minimal integration wrapper (example, not installed into your UI)

In Vite frontend `.env.local`:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
```

Example `src/api/client.js`:

```js
const base = import.meta.env.VITE_API_BASE_URL;
let token = null; // in-memory example; expires on reload
export const setToken = value => { token = value; };
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
  return data;
}
```

Login example: `const {accessToken,user} = await api('/api/auth/login',{method:'POST',body:{email,password}}); setToken(accessToken);` Then redirect according to `user.role`. This example intentionally keeps the token in memory; for persisted sessions, agree on a secure token/cookie design with the team. Avoid storing secrets in public Vite environment variables. `VITE_API_BASE_URL` is public configuration, not a secret. The CSV endpoint returns text, not JSON, so use a separate fetch/download handler.

## Contract conventions

- URL IDs are UUIDs; human tracking numbers such as FG-1234ABCD are searchable display fields, not database IDs.
- Typical list responses: `{ "items": [], "total": 0, "page": 0, "size": 20 }`. `page` is zero-based; `size` max 100. Lists may support `search`, `status`, `sortBy`. Use endpoint-specific Swagger query schemas. Matching partners and network/worker lists may return unpaginated `{items,total}`; company analytics additionally returns `limit`.
- Entity responses use `id`, `createdAt`, `updatedAt`, ISO date strings. Login: `{accessToken, tokenType, expiresAt, user}`; registration: `{company,user,message}`. Password hashes and token hashes are not returned.
- Error response: `{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request", "details": [{"path":"field","message":"..."}] } }`. 400 validation, 401 missing/expired authentication, 403 forbidden, 404 missing or out-of-scope resource, 409 workflow conflict, 429 rate limit, 503 dependency unavailable.
- Parcel statuses: `CREATED`, `MATCHING`, `HANDOVER_PENDING`, `ASSIGNED`, `IN_TRANSIT`, `DELIVERED`, `CANCELLED`. Handover: `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED`. Company: `PENDING`, `ACTIVE`, `REJECTED`, `INACTIVE`. Job: `QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`. Use exact uppercase enum values in requests; format labels visually in React.
- Dashboard response: `{totalParcels,activeDeliveries,completedDeliveries,pendingHandovers,availableCapacity,parcelStatistics,handoverStatistics,capacity}`. Admin adds `totalCompanies,companyStatistics`. Statistics objects are `{total,byStatus}`. `availableCapacity` is number of available slots on future active listings, not a percent. Capacity utilization is `capacity.utilizationPercent`.

## Essential request examples

Register company (`POST /api/auth/register`):
```json
{"companyName":"FastDelivery GmbH","contactPerson":"Demo User","email":"fast@example.test","password":"Use-a-strong-test-password","phone":"+49 123456789","address":"Heilbronn, Germany"}
```

Create parcel (`POST /api/parcels`), with timestamps replaced by dates in the future:
```json
{"name":"Documents","sender":"Sender A","receiver":"Receiver B","origin":"Heilbronn","destination":"Stuttgart","size":"MEDIUM","weightKg":2.5,"deadline":"2030-01-02T18:00:00Z","priority":"STANDARD"}
```

Publish capacity (`POST /api/capacities`), from a different approved company:
```json
{"origin":"Heilbronn","destination":"Stuttgart","vehicleType":"VAN","totalSlots":12,"totalWeightKg":50,"maxParcelSize":"LARGE","startAt":"2030-01-02T08:00:00Z","endAt":"2030-01-02T11:00:00Z","pricePerParcel":4.5,"currency":"EUR"}
```

`POST /api/matching/search` body: `{"parcelId":"<parcel UUID>"}`. Returns HTTP 202 and `{id,status}`. Poll `GET /api/matching/{id}` every 1–2 seconds, stop on `COMPLETED` or `FAILED`, add a client timeout. Completed job contains `results`: array with `capacityId`, `companyId`, `companyName`, `origin`, `destination`, `availableSlots`, `availableWeightKg`, `startAt`, `endAt`, `vehicleType`, `maxParcelSize`, optional `pricePerParcel`, `currency`, `score`.

`POST /api/matching/{id}/request`: `{"capacityId":"<capacity UUID>","note":"Please carry this parcel"}`. Or `POST /api/handovers`: `{"parcelId":"<parcel UUID>","capacityId":"<capacity UUID>"}`. The backend derives sender/receiver from authenticated company and listing; acceptance is not possible by the sender.

`PATCH /api/handovers/{id}/accept`: `{}`. Reject: `{"reason":"No capacity"}`. After accepting, refetch the handover, parcel and capacity endpoints so both UIs update from real state.

`PATCH /api/parcels/{id}/status`: `{"status":"IN_TRANSIT","location":"Heilbronn","message":"Departed"}`. Then `{"status":"DELIVERED","location":"Stuttgart"}`. `POST /api/tracking/{parcelId}/events`: `{"location":"Hub","message":"Parcel arrived at hub"}`.

Admin `PATCH /api/admin/companies/{id}/approve`: no body. Company status: `{"status":"INACTIVE"}`. User role: `{"role":"ADMIN"}`; user status: `{"active":false}`. Reports: `GET /api/admin/reports/export?type=parcels` downloads CSV. Queue/job retry: `POST /api/admin/monitoring/jobs/{id}/retry` returns 202 for a failed job.
