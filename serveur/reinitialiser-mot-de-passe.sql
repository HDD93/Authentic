-- Donner un mot de passe provisoire à quelqu'un qui l'a oublié (Supabase > SQL Editor)
-- Remplace l'e-mail et le mot de passe, puis Run. La ligne renvoyée confirme le changement.
update auth.users
set encrypted_password = extensions.crypt('MotDePasseProvisoire', extensions.gen_salt('bf')), updated_at = now()
where lower(email) = lower('personne@exemple.com')
returning email;
