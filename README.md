# Railway-Client-

Frontend React + Vite + TypeScript client for the Bangladesh Railway booking & live tracking platform.

## Dedicated Portals
- **Passenger Storefront & Login**: `/`, `/login`, `/book-ticket`, `/trains`, `/services`, `/about`, `/dashboard/passenger`, `/pnr`
- **Isolated Staff Portal**: `/staff/login`, `/staff/register`, `/staff/dashboard`
- **Isolated Admin Portal**: `/admin/login`, `/admin/register`, `/admin/dashboard`

## Local Development
```bash
npm install
cp .env.example .env
# Set VITE_API_BASE_URL=http://localhost:3000
npm run dev
```

## Vercel Deployment
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variable: `VITE_API_BASE_URL=https://your-server-domain.vercel.app`
