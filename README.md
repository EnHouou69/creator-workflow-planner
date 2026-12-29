# Creator Workflow Planner

A free, open-source productivity tool for independent YouTube creators.

**Try it:** https://enhouou69.github.io/creator-workflow-planner/

## Features

- Drag-and-drop board and list view
- Quick add: `Desk setup tour friday !high #tech`
- Priority, tags or series, and repeating uploads
- Scripts with video templates and a spoken-length estimate
- Production checklist with your own steps, and reference links
- Month, week, day and agenda calendar, with drag-and-drop rescheduling
- Countdowns for launches, deadlines and dates that matter
- Habit tracker with 7-day check-ins and current and best streaks
- Countdown to the next upload
- Focus timer (25, 5, 15 or a custom 1 to 180 minutes) with session tracking
- Insights: monthly uploads, weekly streak, total focus time and weekly habit check-ins
- Export a full backup (all branches, videos, habits and countdowns), a spreadsheet (CSV) or a calendar file (.ics)
- Undo for deletes, keyboard shortcuts, light and dark themes
- Sidebar with **Accounts** (create an account, sign in, sign out), **Branches** (one separate space for each channel or project) and **Info**
- Optional account sync for branches, videos, habits and countdowns across devices

## Your data

Videos, branches, habits and countdowns are saved in your browser, so the site works without an account. Clearing site data removes them, so export a full backup regularly. If you sign in, your branches, videos, habits and countdowns are also saved to your Supabase account and load on other devices when you sign in there. A full backup includes all four, and importing a backup saves it to your account when you are signed in.

## Turn on accounts (Supabase)

Accounts and syncing use [Supabase](https://supabase.com), a free hosted backend. Creondea still works without it, in this browser only.

1. Create a free project at <https://supabase.com/dashboard>.
2. In the Supabase dashboard, open **SQL Editor**, paste the SQL below and run it. It creates the `branches`, `ideas`, `habits` and `countdowns` tables with Row Level Security, so each user can read and write only their own rows. If you set up your project before habits and countdowns were added, run the whole block again. It is safe to run more than once.
3. Open **Project Settings → API** (or **API Keys**) and copy the **Project URL** and the **anon public** key. In newer projects this key is called the **publishable** key.
4. Paste both values into `config.js` and reload the site.
5. Optional: in **Authentication → Sign In / Providers → Email**, turn off *Confirm email* if you want new accounts to sign in right away. Keep it on for real use.
6. In **Authentication → URL Configuration**, set **Site URL** to your site address, and add the same address to **Redirect URLs**. The *Forgot password?* link only works for addresses on that list.
7. Optional: in **Authentication → Email Templates**, open **Reset password** and check that the link uses `{{ .ConfirmationURL }}`. Then the user returns to your site to type a new password.

```sql
-- Creondea: account data for branches, videos, habits and countdowns
create table if not exists public.branches (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ideas (
  user_id uuid not null references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  id bigint not null,
  data jsonb not null,
  primary key (branch_id, id)
);

create table if not exists public.habits (
  user_id uuid not null references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  id bigint not null,
  data jsonb not null,
  primary key (branch_id, id)
);

create table if not exists public.countdowns (
  user_id uuid not null references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  id bigint not null,
  data jsonb not null,
  primary key (branch_id, id)
);

alter table public.branches enable row level security;
alter table public.ideas enable row level security;
alter table public.habits enable row level security;
alter table public.countdowns enable row level security;

drop policy if exists "Users manage their own branches" on public.branches;
drop policy if exists "Users manage their own ideas" on public.ideas;
drop policy if exists "Users manage their own habits" on public.habits;
drop policy if exists "Users manage their own countdowns" on public.countdowns;

create policy "Users manage their own branches" on public.branches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their own ideas" on public.ideas
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their own habits" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their own countdowns" on public.countdowns
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Signed-in users can use the four tables. Row Level Security still limits them to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.branches, public.ideas, public.habits, public.countdowns to authenticated;
```

How it works:

- **Signed out:** branches, videos, habits and countdowns stay in this browser only.
- **Sign up or sign in:** the account's branches, videos, habits and countdowns load from Supabase. Branches with local data made while signed out are added to the account. Branches that belong to a different account stay out.
- **Forgot password:** the user enters their email and gets a reset link. The link opens this site, asks for a new password, and saves it to the account.
- **Saving changes:** adding, editing or deleting a video, habit or countdown saves it to this browser and then to your account. If a save fails, the Accounts panel shows a clear message and Creondea retries. Deleting a branch deletes its saved account data too.
- **Auto-refresh and sync status:** while you are signed in, Creondea checks for changes from your other devices every 15 seconds and when the tab becomes active again. Changes appear without a reload. The Accounts panel shows the sync state, the last sync time and a **Sync now** button.
- **Branches:** each branch keeps its own videos, habits, countdowns, calendar and insights. Switching a branch loads its data from the account.
- **Info:** shows the account, the sync state, the last sync time, where data is saved, and how many branches, videos, habits and countdowns you have.

`config.js` holds only the Project URL and the public anon key. Row Level Security protects the data. Never put the service role key in `config.js`.

## Run it locally

Download the files and open `index.html` in a browser. No build step is needed.

## Built with

HTML, CSS and JavaScript. This is a learning project.

## License

MIT. See [LICENSE](LICENSE).
