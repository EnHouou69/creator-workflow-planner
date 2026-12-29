# Creator Workflow Planner

A free, open-source productivity tool for independent YouTube creators.

**Try it:** https://enhouou69.github.io/creator-workflow-planner/

## Features

- Drag-and-drop board and list view
- Quick add: `Desk setup tour friday !high #tech`
- Priority, tags or series, and repeating uploads
- Scripts with video templates and a spoken-length estimate
- Production checklist with your own steps, and reference links
- Month, week and agenda calendar
- Countdown to the next upload
- Focus timer (25, 5 and 15 minutes)
- Insights: monthly uploads, weekly streak and focus time
- Export a backup, a spreadsheet (CSV) or a calendar file (.ics)
- Undo for deletes, keyboard shortcuts, light and dark themes
- Sidebar with **Accounts** (create an account, sign in, sign out), **Branches** (one separate space for each channel or project) and **Info**

## Your data

Ideas are saved only in your browser. Clearing site data removes them, so export a backup regularly. If you sign in, your branches and videos are also saved to your Supabase account.

## Turn on accounts (Supabase)

Accounts and syncing use [Supabase](https://supabase.com), a free hosted backend. Creondea still works without it, in this browser only.

1. Create a free project at <https://supabase.com/dashboard>.
2. In the Supabase dashboard, open **SQL Editor**, paste the SQL below and run it. It creates the `branches` and `ideas` tables with Row Level Security, so each user can read and write only their own rows.
3. Open **Project Settings → API** (or **API Keys**) and copy the **Project URL** and the **anon public** key. In newer projects this key is called the **publishable** key.
4. Paste both values into `config.js` and reload the site.
5. Optional: in **Authentication → Sign In / Providers → Email**, turn off *Confirm email* if you want new accounts to sign in right away. Keep it on for real use.
6. In **Authentication → URL Configuration**, set **Site URL** to your site address, and add the same address to **Redirect URLs**. The *Forgot password?* link only works for addresses on that list.
7. Optional: in **Authentication → Email Templates**, open **Reset password** and check that the link uses `{{ .ConfirmationURL }}`. Then the user returns to your site to type a new password.

```sql
-- Creondea: account data for branches and videos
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

alter table public.branches enable row level security;
alter table public.ideas enable row level security;

drop policy if exists "Users manage their own branches" on public.branches;
drop policy if exists "Users manage their own ideas" on public.ideas;

create policy "Users manage their own branches" on public.branches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage their own ideas" on public.ideas
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Signed-in users can use the two tables. Row Level Security still limits them to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.branches, public.ideas to authenticated;
```

How it works:

- **Signed out:** branches and videos stay in this browser only.
- **Sign up or sign in:** the account's branches and videos load from Supabase. Branches with videos made on this device while signed out are added to the account. Branches that belong to a different account stay out.
- **Forgot password:** the user enters their email and gets a reset link. The link opens this site, asks for a new password, and saves it to the account.
- **Branches:** each branch keeps its own videos, calendar and insights. Switching a branch loads its videos.
- **Info:** shows the account, where data is saved, and how many branches and videos you have.

`config.js` holds only the Project URL and the public anon key. Row Level Security protects the data. Never put the service role key in `config.js`.

## Run it locally

Download the files and open `index.html` in a browser. No build step is needed.

## Built with

HTML, CSS and JavaScript. This is a learning project.

## License

MIT. See [LICENSE](LICENSE).
