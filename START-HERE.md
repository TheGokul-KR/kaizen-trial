# KAIZEN trial setup

Open this trial copy of the `KAIZEN` folder in VS Code. Follow [TRIAL-SETUP.md](TRIAL-SETUP.md) for the hosted trial website and Android app.

## Run it locally

Use Node.js 24 and a separate MongoDB database. Create a new `Backend/.env`, set `MONGO_URI` to the test database, and generate a new `JWT_SECRET`. Use trial credentials for Brevo, ImageKit, and Web Push if you want to test those integrations.

In a VS Code terminal for the backend:

```powershell
cd Backend
npm ci
npm start
```

In a separate terminal for the frontend:

```powershell
cd Frontend/hostel-frontend
npm ci
npm run dev
```

The development frontend uses `http://localhost:3000/api` by default. Use `VITE_API_BASE_URL` in the frontend environment if your local API uses a different address.

## Replace a department head

1. Open **Admin → HODs** with an account that can manage HODs.
2. Deactivate the outgoing HOD and choose **Invite replacement** on their entry.
3. Enter the new person's name, email, and faculty ID. The department is prefilled.
4. After activation, the new HOD can review open tickets for that department. Ticket history retains the original reporter.

## Hosted trial

Deploy the frontend and backend together using the settings in [TRIAL-SETUP.md](TRIAL-SETUP.md). The hosted build uses the API on the trial website's own address. Use test accounts and sample tickets for the trial.
