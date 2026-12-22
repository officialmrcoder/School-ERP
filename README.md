# 🏫 School ERP — Multi-School Management System

A modern, responsive **School ERP (Enterprise Resource Planning)** web application built with **Next.js 14 (App Router)**, **Supabase**, and **Tailwind CSS**. It streamlines daily school operations across multiple campuses with role-based dashboards for **Super Admin**, **Principal**, and **Info/Front-Desk Staff**.

---

## ✨ Features

### 🔐 Role-Based Access Control
- **Admin Portal (`/admin`)**
  - Overview dashboard with system statistics
  - Add, manage, and oversee multiple schools/campuses
  - Create and manage user accounts (Principals & Info Staff) with CNIC-based login
- **Principal Portal (`/principal`)**
  - Campus dashboard and quick metrics
  - Academic sessions & class management
  - Student admissions with automatic registration number & roll number generation
  - Student transfers between sessions/classes
  - Student withdrawal ("Student Left") management
  - Advanced student search (by name, roll number, etc.)
  - Fee collection & student fee ledger tracking
  - Daily attendance marking & tracking
  - Subject-wise test creation & marks entry
  - Daily Collection Report (**DCR**) generation
- **Info / Front-Desk Portal (`/info`)**
  - Quick dashboard overview
  - Student admissions
  - Student search
  - Fee collection & ledger view
  - Attendance management
  - Test marks management

---

## 🛠️ Tech Stack

- **Framework:** [Next.js 14](https://nextjs.org/) (App Router)
- **UI & Styling:** [React 18](https://react.dev/) & [Tailwind CSS](https://tailwindcss.com/)
- **Backend / Database:** [Supabase](https://supabase.com/) (`@supabase/supabase-js` with Realtime support)
- **Deployment:** [Vercel](https://vercel.com/)

---

## 📁 Project Structure

```text
school-erp/
├── app/
│   ├── admin/          # Super Admin dashboard, schools & users management
│   ├── info/           # Front-desk / Info staff portal
│   ├── principal/      # Principal portal (sessions, admissions, fees, DCR, etc.)
│   ├── login/          # Authentication page
│   ├── globals.css     # Global styles
│   ├── layout.js       # Root layout
│   └── page.js         # Entry redirect to /login
├── components/
│   ├── Header.js       # Top navigation bar
│   └── Sidebar.js      # Role-based collapsible sidebar navigation
├── lib/
│   ├── schoolUtils.js  # Helper functions (classes, sessions, roll/reg numbers, balances)
│   └── supabase.js     # Supabase client configuration
├── next.config.mjs     # Next.js configuration
├── tailwind.config.js  # Tailwind CSS configuration
└── package.json        # Dependencies and scripts
```

---

## 🚀 Getting Started (Local Setup)

### 1. Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher
- A [Supabase](https://supabase.com/) project

### 2. Clone the Repository
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
cd YOUR_REPO_NAME
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Create a `.env.local` file in the root directory and add your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> **Note:** Never commit `.env.local` to GitHub. It is already included in `.gitignore`.

### 5. Run the Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. It will automatically redirect you to `/login`.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server locally |
| `npm run lint` | Run ESLint code quality checks |

---

## 🗄️ Supabase Database Tables

The application interacts with the following core tables in Supabase:
- `schools`
- `users`
- `sessions`
- `students`
- `fee_collection`
- `attendance`
- `tests`
- `test_marks`

---

## ☁️ Deployment on Vercel

1. Push this repository to **GitHub**.
2. Sign in to [Vercel](https://vercel.com/) and click **Add New → Project**.
3. Import your GitHub repository.
4. Confirm **Framework Preset** is set to **Next.js**.
5. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
6. Click **Deploy**.

Every future push to your `main` branch will automatically trigger a new deployment on Vercel.

---

## 📄 License

This project is private / for internal educational management use.
