# FlowGrid endpoint inventory

73 application API method/path combinations. `/health`, `/docs` and `/openapi.json` are additional infrastructure endpoints.

All IDs in URL paths are UUIDs, not displayed tracking numbers.

## auth (6)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | PUBLIC | Register courier company |
| POST | `/api/auth/login` | PUBLIC | Login user or admin |
| GET | `/api/auth/me` | ANY | Get logged-in user details |
| POST | `/api/auth/forgot-password` | PUBLIC | Request password reset |
| POST | `/api/auth/reset-password` | PUBLIC | Reset password with one-time token |
| POST | `/api/auth/logout` | ANY | Logout and revoke bearer session |

## dashboard (3)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/dashboard` | COMPANY | Company dashboard statistics |
| GET | `/api/dashboard/recent-activities` | COMPANY | Recent company activities |
| GET | `/api/dashboard/parcel-statistics` | COMPANY | Company parcel statistics |

## companies (3)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/companies/me` | COMPANY | Own company details |
| PUT | `/api/companies/me` | COMPANY | Update own company profile |
| PATCH | `/api/companies/me/password` | COMPANY | Change password |

## parcels (7)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/parcels` | COMPANY | Create parcel |
| GET | `/api/parcels` | COMPANY | List own and assigned parcels |
| GET | `/api/parcels/{id}` | COMPANY | Parcel details |
| PUT | `/api/parcels/{id}` | COMPANY | Update editable parcel details |
| PATCH | `/api/parcels/{id}/cancel` | COMPANY | Cancel parcel before assignment |
| GET | `/api/parcels/{id}/history` | COMPANY | Parcel history |
| PATCH | `/api/parcels/{id}/status` | COMPANY | Update permitted delivery status |

## capacities (6)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/capacities` | COMPANY | Add own delivery capacity |
| GET | `/api/capacities` | COMPANY | List own capacities |
| GET | `/api/capacities/available` | COMPANY | Find active partner capacity |
| GET | `/api/capacities/{id}` | COMPANY | Capacity details |
| PUT | `/api/capacities/{id}` | COMPANY | Update own capacity |
| DELETE | `/api/capacities/{id}` | COMPANY | Remove unbooked own capacity |

## matching (4)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/matching/search` | COMPANY | Queue matching search for parcel |
| GET | `/api/matching/{id}` | COMPANY | Get matching job and results |
| GET | `/api/matching/{id}/partners` | COMPANY | Get matched courier companies with eligible capacities |
| POST | `/api/matching/{id}/request` | COMPANY | Request handover from a matching result |

## handovers (7)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/handovers` | COMPANY | Create handover request for a specific capacity |
| GET | `/api/handovers/incoming` | COMPANY | Incoming requests |
| GET | `/api/handovers/outgoing` | COMPANY | Outgoing requests |
| GET | `/api/handovers/history` | COMPANY | Decided handover history |
| GET | `/api/handovers/{id}` | COMPANY | Handover details |
| PATCH | `/api/handovers/{id}/accept` | COMPANY | Accept incoming request and reserve capacity |
| PATCH | `/api/handovers/{id}/reject` | COMPANY | Reject incoming request |

## tracking (3)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/tracking/{parcelId}` | COMPANY | Parcel tracking details |
| GET | `/api/tracking/{parcelId}/history` | COMPANY | Delivery timeline |
| POST | `/api/tracking/{parcelId}/events` | COMPANY | Add manual tracking event |

## admin/dashboard (4)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/dashboard` | ADMIN | Overall platform statistics |
| GET | `/api/admin/dashboard/parcel-statistics` | ADMIN | Platform parcel statistics |
| GET | `/api/admin/dashboard/company-statistics` | ADMIN | Courier company statistics |
| GET | `/api/admin/dashboard/recent-activities` | ADMIN | Recent platform activities |

## admin/companies (5)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/companies` | ADMIN | List registered companies |
| GET | `/api/admin/companies/{id}` | ADMIN | Company details |
| PATCH | `/api/admin/companies/{id}/approve` | ADMIN | Approve pending company |
| PATCH | `/api/admin/companies/{id}/reject` | ADMIN | Reject pending company |
| PATCH | `/api/admin/companies/{id}/status` | ADMIN | Activate or deactivate approved company |

## admin/parcels (3)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/parcels` | ADMIN | View all platform parcels |
| GET | `/api/admin/parcels/statistics` | ADMIN | Platform parcel statistics |
| GET | `/api/admin/parcels/{id}` | ADMIN | View parcel details |

## admin/handovers (3)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/handovers` | ADMIN | All platform handover requests |
| GET | `/api/admin/handovers/statistics` | ADMIN | Platform handover statistics |
| GET | `/api/admin/handovers/{id}` | ADMIN | Handover details (read-only) |

## admin/network (4)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/network/companies` | ADMIN | Network company locations (address data) |
| GET | `/api/admin/network/hubs` | ADMIN | Route hubs derived from active capacities |
| GET | `/api/admin/network/zones` | ADMIN | Delivery zones derived from route destinations |
| GET | `/api/admin/network/capacities` | ADMIN | Network capacity inventory |

## admin/users (4)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/users` | ADMIN | List platform users |
| GET | `/api/admin/users/{id}` | ADMIN | User details |
| PATCH | `/api/admin/users/{id}/role` | ADMIN | Change another user role and revoke sessions |
| PATCH | `/api/admin/users/{id}/status` | ADMIN | Activate/deactivate another user |

## admin/analytics (4)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/analytics` | ADMIN | Overall platform analytics |
| GET | `/api/admin/analytics/deliveries` | ADMIN | Delivery performance |
| GET | `/api/admin/analytics/companies` | ADMIN | Company performance |
| GET | `/api/admin/analytics/capacity` | ADMIN | Capacity utilization |

## admin/reports (1)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/reports/export` | ADMIN | Download CSV report |

## admin/monitoring (6)

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/monitoring/health` | ADMIN | Check database, RabbitMQ and worker health |
| GET | `/api/admin/monitoring/workers` | ADMIN | Worker heartbeats |
| GET | `/api/admin/monitoring/queues` | ADMIN | Live RabbitMQ queue metrics |
| GET | `/api/admin/monitoring/jobs` | ADMIN | Background jobs |
| GET | `/api/admin/monitoring/jobs/failed` | ADMIN | Failed background jobs |
| POST | `/api/admin/monitoring/jobs/{id}/retry` | ADMIN | Retry failed matching job |
