
# rjs-backend-node

Node/Express backend compatible with the provided React frontend.

How to run:
1. cd rjs-backend-node
2. npm install
3. npm start

The server listens on port 8080 by default. Endpoints:
- POST /api/auth/login
- POST /api/auth/signup
- GET  /api/users/me
- GET  /api/submissions
- POST /api/submissions (multipart/form-data with field 'file' for PDF)
- GET  /api/submissions/:id
- PUT  /api/submissions/:id
- DELETE /api/submissions/:id

Uploaded PDFs are stored in /uploads and submissions saved to submissions.json.

This backend intentionally provides demo auth and is safe to run locally.
