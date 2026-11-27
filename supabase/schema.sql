-- ============================================================================
-- Supabase Schema for "Нейронні мережі — Інтерактивний підручник"
-- Run this script in Supabase Dashboard → SQL Editor (idempotent / safe to re-run)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. User profiles (students and single teacher)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  student_group text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz not null default now()
);

-- 2. Student quiz answers (1 row per student + question)
create table if not exists public.quiz_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  lecture_id text not null,
  question_id text not null,
  selected_option integer not null,
  is_correct boolean not null,
  updated_at timestamptz not null default now(),
  unique (user_id, question_id)
);

create index if not exists idx_quiz_answers_user_id on public.quiz_answers(user_id);
create index if not exists idx_quiz_answers_lecture_id on public.quiz_answers(lecture_id);

-- 3. Messages from students to the teacher (with teacher replies)
create table if not exists public.teacher_messages (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  lecture_id text,
  subject text not null,
  body text not null,
  teacher_reply text,
  replied_at timestamptz,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_teacher_messages_student_id on public.teacher_messages(student_id);
create index if not exists idx_teacher_messages_created_at on public.teacher_messages(created_at desc);

-- 3b. Managed academic groups (teacher can create/delete; students pick from list)
create table if not exists public.student_groups (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);

insert into public.student_groups (name)
values ('КС-31'), ('КС-32')
on conflict (name) do nothing;

-- 3c. Teacher-edited lecture content & custom quiz questions
create table if not exists public.lecture_overrides (
  lecture_id text primary key,
  title text not null,
  subtitle text not null default '',
  rich_html text not null,
  custom_quiz jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 4. Helper functions (security definer to avoid RLS recursion)
create or replace function public.is_teacher()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher'
  );
$$;

create or replace function public.get_my_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Safe RPC for teacher to delete a student completely (from auth.users + cascading profiles/answers/messages)
create or replace function public.delete_student(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_teacher() then
    raise exception 'Тільки викладач може видаляти студентів';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = target_user_id and role = 'student'
  ) then
    raise exception 'Студента не знайдено або користувач не є студентом';
  end if;

  delete from auth.users where id = target_user_id;
end;
$$;

-- 5. Auto-create profile on signup (ALWAYS as 'student' — impossible to self-register as teacher!)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, student_group, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'student_group', ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 6. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.teacher_messages enable row level security;
alter table public.student_groups enable row level security;
alter table public.lecture_overrides enable row level security;

-- Policies for lecture_overrides (everyone reads, ONLY teacher writes)
drop policy if exists "Anyone can view lecture overrides" on public.lecture_overrides;
create policy "Anyone can view lecture overrides"
  on public.lecture_overrides for select
  using (true);

drop policy if exists "Teacher can insert lecture overrides" on public.lecture_overrides;
create policy "Teacher can insert lecture overrides"
  on public.lecture_overrides for insert
  with check (public.is_teacher());

drop policy if exists "Teacher can update lecture overrides" on public.lecture_overrides;
create policy "Teacher can update lecture overrides"
  on public.lecture_overrides for update
  using (public.is_teacher())
  with check (public.is_teacher());

drop policy if exists "Teacher can delete lecture overrides" on public.lecture_overrides;
create policy "Teacher can delete lecture overrides"
  on public.lecture_overrides for delete
  using (public.is_teacher());

-- Policies for student_groups
drop policy if exists "Anyone can view student groups" on public.student_groups;
create policy "Anyone can view student groups"
  on public.student_groups for select
  using (true);

drop policy if exists "Teacher can create student groups" on public.student_groups;
create policy "Teacher can create student groups"
  on public.student_groups for insert
  with check (public.is_teacher());

drop policy if exists "Teacher can delete student groups" on public.student_groups;
create policy "Teacher can delete student groups"
  on public.student_groups for delete
  using (public.is_teacher());

-- Policies for profiles (users can edit their own name/group, NEVER change their role)
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_teacher());

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'student');

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.get_my_role());

-- Policies for quiz_answers
drop policy if exists "Users can view own answers and teachers view all" on public.quiz_answers;
create policy "Users can view own answers and teachers view all"
  on public.quiz_answers for select
  using (auth.uid() = user_id or public.is_teacher());

drop policy if exists "Users can insert own answers" on public.quiz_answers;
create policy "Users can insert own answers"
  on public.quiz_answers for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own answers" on public.quiz_answers;
create policy "Users can update own answers"
  on public.quiz_answers for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own answers" on public.quiz_answers;
create policy "Users can delete own answers"
  on public.quiz_answers for delete
  using (auth.uid() = user_id);

-- Policies for teacher_messages
drop policy if exists "Students view own messages and teacher views all" on public.teacher_messages;
create policy "Students view own messages and teacher views all"
  on public.teacher_messages for select
  using (auth.uid() = student_id or public.is_teacher());

drop policy if exists "Students can send messages to teacher" on public.teacher_messages;
create policy "Students can send messages to teacher"
  on public.teacher_messages for insert
  with check (auth.uid() = student_id);

drop policy if exists "Teacher can reply and mark messages read" on public.teacher_messages;
create policy "Teacher can reply and mark messages read"
  on public.teacher_messages for update
  using (public.is_teacher());

-- ============================================================================
-- 7. Create ONE dedicated Teacher account directly in DB
--    Email:    inna.khavina@karazin.ua
--    Password: TeacherNN2026!
-- ============================================================================
do $$
declare
  v_teacher_email text := 'inna.khavina@karazin.ua';
  v_teacher_pass  text := 'TeacherNN2026!';
  v_teacher_name  text := 'Хавіна Інна Петрівна';
  v_user_id       uuid;
begin
  select id into v_user_id from auth.users where email = v_teacher_email;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      created_at,
      updated_at
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_teacher_email,
      extensions.crypt(v_teacher_pass, extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', v_teacher_name),
      '',
      '',
      '',
      '',
      now(),
      now()
    );

    insert into auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    )
    values (
      gen_random_uuid(),
      v_user_id,
      v_user_id::text,
      jsonb_build_object('sub', v_user_id::text, 'email', v_teacher_email),
      'email',
      now(),
      now(),
      now()
    );
  end if;

  insert into public.profiles (id, email, full_name, student_group, role)
  values (v_user_id, v_teacher_email, v_teacher_name, 'Викладач', 'teacher')
  on conflict (id) do update
  set
    role = 'teacher',
    full_name = excluded.full_name,
    student_group = 'Викладач';
end $$;
