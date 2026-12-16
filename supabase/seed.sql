-- Run after schema.sql and after configuring storage/public hosting.
-- These records reflect the existing portfolio content. If you change the bundled
-- images to Supabase Storage URLs later, update image_url in the dashboard.
insert into public.projects(title,short_description,description,image_url,tools,github_url,demo_url,status,category,is_featured,is_public,display_order)
select 'VigilantLink','A browser extension designed to help identify suspicious links while browsing.','It provides hover-based link previews and layered URL analysis with a privacy-conscious detection workflow.','images/vigilantlink.png',array['JavaScript','Manifest V3','Python','FastAPI','Redis'],'https://github.com/Rhishabh01/VigilantLink',null,'Reworking','software',true,true,1
where not exists(select 1 from public.projects where title='VigilantLink');
insert into public.projects(title,short_description,description,image_url,tools,github_url,demo_url,status,category,is_featured,is_public,display_order)
select 'Drone Rush','A top-down drone game built around timed landings and obstacle navigation.','Players guide the drone through hazards and reach the landing pad before the countdown ends.','images/drone-rush.png',array['Unity','C#','Game Design','Pixel Art'],null,'https://xplorerdev.itch.io/drone-rush','Published','games',true,true,2
where not exists(select 1 from public.projects where title='Drone Rush');
insert into public.projects(title,short_description,description,image_url,tools,status,category,is_public,display_order)
select 'ThreatMesh','An Android security analysis project focused on APK files and QR-code destinations.','The planned workflow combines static and dynamic inspection, rule-based risk scoring, and locally generated explanations.',null,array['Kotlin','Jetpack Compose','Room','Security Analysis'],'Work in progress','software',true,3
where not exists(select 1 from public.projects where title='ThreatMesh');
insert into public.projects(title,short_description,description,image_url,tools,status,category,is_public,display_order)
select 'Stylized Character','A low-poly character modeled in Blender, with separate clothing elements, material-based details, and rigging and deformation work.','The focus is on preparing the character for animation. The existing portfolio image is an external visual reference, not an original render.',null,array['Blender','3D Modeling','Materials','Rigging'],'In progress','3d',true,4
where not exists(select 1 from public.projects where title='Stylized Character');
insert into public.certificates(title,issuer,issue_date,image_url,is_public,display_order)
select 'Game Developer Intern','Arteon Interactive Private Limited','2026-11-16','images/arteon-internship-certificate.jpg',true,1
where not exists(select 1 from public.certificates where title='Game Developer Intern');
insert into public.certificates(title,issuer,issue_date,image_url,is_public,display_order)
select 'First Place — Agentic AI','Hacknovate 2025 · Methodist College of Engineering and Technology','2025-01-01','images/hacknovate-2025-certificate.jpg',true,2
where not exists(select 1 from public.certificates where title='First Place — Agentic AI');

-- After creating your owner user in Supabase Auth, add their UUID:
-- insert into public.owner_accounts(user_id) values ('YOUR_AUTH_USER_UUID');
