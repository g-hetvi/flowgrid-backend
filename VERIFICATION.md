# Verification of native edition

- Preserved the original 73 method/path definitions (6 auth, 33 company, 34 admin). The endpoint-manifest structural test confirms the routes are present, without duplicate method/path pairs.
- `npm test`: 9 passing dependency-free unit/structure tests, including generation of matching local credentials and preservation of an existing `.env`.
- `node --check`: passed for all JavaScript files, including the native launchers and the local admin console.
- Headless Chromium smoke test with a substituted `fetch` (mock API responses): login, navigation across all eight admin sections, company details and approval, CSV export request, monitoring tabs and logout worked without JavaScript exceptions. This verifies browser logic, not the real backend or download contents.
- Full native Windows service startup, real MongoDB replica-set initialization, RabbitMQ connection/queue processing, HTTP integration tests, actual CSV file contents, and browser-to-real-API integration have not been verified here. Run the provided integration smoke test locally after starting services. It creates demo records in your database; use a disposable database.
- No Docker files, dependencies installed in the archive, generated `.env` credentials, or database files are included. Install native prerequisites using README.md. The admin console is intended for local development; final React UI integration remains the frontend teammate's work.
