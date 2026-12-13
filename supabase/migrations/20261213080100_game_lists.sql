alter table public.savefile_games drop constraint game_status,add constraint game_status check (data->>'status' in ('playing','completed','hold','backlog','wishlist') and jsonb_typeof(data->'status')='string');
alter table public.savefile_games add column added_at timestamptz;
alter table public.savefile_games alter column added_at set default now();
