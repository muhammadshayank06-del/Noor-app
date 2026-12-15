# Noor App — School Management Starter

A responsive Next.js dashboard starter for **Noor App**, initially configured for
**Quaid-e-Azam Model College, Tazagra**.

## Included in this first build

- Responsive school administration dashboard
- Admin, teacher, student and parent portal structure
- Overview cards, attendance chart, quick actions and recent activity
- Navigation placeholders for students, teachers, classes, attendance, fees,
  examinations, homework and messages
- Supabase client configuration
- Initial PostgreSQL schema for core school records
- PWA manifest so the web app can be installed on supported devices

The dashboard currently uses clearly illustrative sample figures. It is not yet
connected to live student records, login, payment services, or notifications.

## Requirements

- Node.js 20.9 or newer
- A Supabase account
- A Vercel account for free-tier deployment

## Run locally

1. Extract this ZIP.
2. Open the project folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env.local`.
5. Run `npm run dev`.
6. Open `http://localhost:3000`.

The dashboard preview can run without Supabase credentials.

## Connect Supabase

1. Create a Supabase project.
2. Open **Project Settings → API**.
3. Copy the Project URL and anon/public key into `.env.local`:

   `NEXT_PUBLIC_SUPABASE_URL=...`

   `NEXT_PUBLIC_SUPABASE_ANON_KEY=...`

4. Open **SQL Editor** in Supabase.
5. Run the contents of `supabase/schema.sql`.

Do not put a Supabase service-role key in browser code or in a `NEXT_PUBLIC_`
variable. The included SQL is a development starting point; its policies must
be strengthened before storing real student, parent, attendance or fee data.

## Deploy free on Vercel

1. Push this folder to a private GitHub repository.
2. Import that repository into Vercel.
3. Add the two Supabase environment variables in Vercel project settings.
4. Deploy. Vercel will provide a free `*.vercel.app` address.
5. Connect a custom domain later if required.

## Suggested development sequence

1. Secure authentication and role-based access.
2. Student admission and student profiles.
3. Teacher and class management.
4. Daily attendance.
5. Fees, dues and printable receipts.
6. Exams, marks and report cards.
7. Homework, announcements and parent messaging.
8. Installable Android packaging and Play Store preparation.

## Project identity

- App: Noor App
- Institution: Quaid-e-Azam Model College, Tazagra
- Initial administrator contact: muhammadshayank06@gmail.com
- Hosting preference: free tier
