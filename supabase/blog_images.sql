-- Imported covers are bounded, optimized JPEGs stored with the same private post.
-- They inherit post RLS and only travel through sharing when the post is published.
alter table public.savefile_posts drop constraint savefile_posts_image_check;
alter table public.savefile_posts add constraint savefile_posts_image_check check (
 (char_length(image)<=2048 and (image='' or image ~ '^https://[^[:space:]]+$'))
 or (char_length(image)<=700000 and image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')
);
