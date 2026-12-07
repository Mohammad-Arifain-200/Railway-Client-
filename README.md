# Bangladesh Railway — Frontend Client

[![React](https://img.shields.io/badge/React-TypeScript-61dafb?style=flat-square)](#)
[![Vite](https://img.shields.io/badge/Build-Vite-646cff?style=flat-square)](#)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-06b6d4?style=flat-square)](#)
[![Vercel](https://img.shields.io/badge/Deployed-Vercel-000000?style=flat-square)](#)

Frontend web application for the **Bangladesh Railway Full-Stack Ticketing & Live Train Operations Platform**. Built with **React, TypeScript, Vite, and Tailwind CSS**, and configured for deployment on **Vercel** (`vercel.json`) alongside the backend API server.

---

## How It Is Built & What Is Used

- **Core Stack:** **React** + **TypeScript** for structured pages and components, **Vite** for fast bundling, and **Tailwind CSS** for responsive styling, semantic status badges, and `tabular-nums` numeric alignment.
- **Booking & Ticket Utilities:** Dedicated logic in `src/utils/bookingUtils.ts` for intermediate station segment validation, boarding/arrival times, and distance-proportioned fares, plus `src/utils/pdfTicket.ts` for PDF e-tickets and counter stubs.
- **Role-Based Portals:** Separate entry and dashboard views for **Passengers**, **Staff**, and **Admins** with route/role protection and MongoDB-backed persistence via the backend API.

---

## Key Features

### Passenger & Ticketing Experience
- **Intermediate Segment Booking:** Search trains, choose exact `fromStation` and `toStation` stops along a train's stoppage list (such as `Dhaka -> Cumilla` on a `Dhaka -> Chattogram` train), select seats/classes, and see segment departure/arrival times and segment fares.
- **E-Ticket, PDF & PNR Lookup:** View digital boarding passes, download PDF tickets/stubs, and look up bookings by PNR or passenger history.
- **Live Train Tracker & Portals:** Check live train status/delays and switch across portals (`/portals`, `/login`, `/staff/login`, `/admin/login`).

### Admin Command Center (`/admin/dashboard`)
- **Executive Overview:** KPI cards, payment gateway and seat-class analytics, and top corridors.
- **Fleet & Stations:** Create, edit, toggle active status, or delete trains; manage dynamic stoppages and fares; and add or remove stations.
- **Bookings & Refunds:** Search bookings, inspect tickets in `BookingDetailDrawer.tsx`, process refunds, approve/reject/delete Staff refund requests, view transaction ledger, and export CSV.
- **Live Operations & Service Alerts:** Update delay minutes, assign platforms, and manage service alerts.
- **Staff & Access Control:** Edit staff station/employee IDs, assign trains, and suspend, unblock, or delete accounts (with self-protection guards).
- **Audit Logs & Policy Settings:** Review administrative/operational action logs and booking policy settings.

### Staff Operations Portal (`/staff/dashboard`)
- **PNR & Passenger Lookup:** Search by PNR, passenger name, phone, or email, and mark tickets as `Verified / Boarded`.
- **Assisted Counter Ticket Issuance:** Issue counter tickets using live coach/seat availability and server-calculated fares.
- **Live Schedule, Cancellations & Shift Notes:** Update train delays/platforms, submit cancellation/refund requests, and log or resolve shift handover/incident notes with active service alerts shown in the header.

---

## Portal Access & Credentials

> **Note:** Keep these test/demo credentials secure and update them in environment variables before production use.

| Portal | Login URL | Email | Password / Passcode |
| :--- | :--- | :--- | :--- |
| **Admin Portal** | `https://railway-client.vercel.app/admin/login` | `BR_Admin@2026#91` | `Admin@Railway2026` |
| **Staff Portal** | `https://railway-client.vercel.app/staff/login` | `staff@railway.gov.bd` | `BR_Staff@2026#47` |

---

## Project Structure

```text
├── public/
│   └── assets/             # Videos, images, and media assets
├── src/
│   ├── assets/images/      # Railway & express train images
│   ├── components/
│   │   ├── admin/          # BookingDetailDrawer.tsx & TrainEditorModal.tsx
│   │   ├── BookingBar.tsx
│   │   ├── ConfirmModal.tsx
│   │   ├── LiveTrainTracker.tsx
│   │   ├── Navbar.tsx
│   │   └── RailwayTicketCard.tsx
│   ├── data/
│   │   └── railwayData.ts  # Stations, trains, classes & route data
│   ├── pages/
│   │   ├── HomePage.tsx
│   │   ├── TrainsPage.tsx
│   │   ├── TrainDetailsPage.tsx
│   │   ├── BookTicketPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── PortalsPage.tsx
│   │   ├── AdminAuthPage.tsx
│   │   ├── AdminDashboardPage.tsx
│   │   ├── StaffAuthPage.tsx
│   │   └── StaffDashboardPage.tsx
│   ├── utils/
│   │   ├── bookingUtils.ts # Segment stops, timing & fare helpers
│   │   └── pdfTicket.ts    # PDF e-ticket & stub generator
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   └── types.ts
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json
└── vite.config.ts
