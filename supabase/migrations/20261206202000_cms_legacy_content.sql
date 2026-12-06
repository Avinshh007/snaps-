-- One-time bootstrap from the original Snap Stories website (main @ 6f3a46c).
-- Original assets stay intact. Instagram only supplied links, not source video files.
-- Confirm continued permission for original review screenshots at cutover.
-- Existing unverified text-only sample stories are preserved as DRAFTS, never added as new public reviews.
begin;
create table if not exists cms_private.migration_receipts (
  name text primary key,
  applied_at timestamptz not null default now()
);
revoke all on cms_private.migration_receipts from public, anon, authenticated;
do $$
begin
  insert into cms_private.migration_receipts(name) values ('pre-cms-content-v1') on conflict do nothing;
  if not found then return; end if;
  insert into public.media_library(legacy_key,title,category,resource_type,legacy_url,legacy_thumbnail,legacy_creator,status,display_order) values
   ('g-1','Great Indian Wedding','Wedding','video','https://www.instagram.com/reel/DaxnbhEzfAb/?igsh=MW1mM2wydDM3cWJqcg==','wedding1.jpg','snap stories','published',0),
   ('g-2','Night sangeet','Sangeet','video','https://www.instagram.com/reel/DavEXe0T5JK/?igsh=MWVjYTdjd3F4YXpqag%3D%3D','wedding2.jpg','Snap stories','published',1),
   ('g-3','Baby girl Birthday Celebration','Birthday','video','https://www.instagram.com/reel/DYOSlT_zqkS/?igsh=MXNicnNkeTUxY2NzcQ==','babyday.jpg','Vikramaditya Roy','published',2),
   ('g-4','Luxary on wheels range rover','Car shoot','video','https://www.instagram.com/reel/DXf_Qvsk7M0/?igsh=cTNxdmt2eHdzMHht','car.jpg','snap stories','published',3)
   on conflict (legacy_key) do nothing;
  insert into public.homepage_reels(legacy_key,media_id,status,display_order)
  select 'home-'||m.legacy_key,m.id,'published',m.display_order from public.media_library m
  where m.legacy_key in ('g-1','g-2','g-3','g-4')
  on conflict (legacy_key) do nothing;
  insert into public.reviews(legacy_key,customer_name,event_type,rating,description,legacy_photo,legacy_video_url,city,platform,status,display_order) values
   ('sc-1','Bhargava Veduru & Team','Wedding Reel Edit',5,'Quality is too good as well as the editing... First client, first smile! So grateful!','review1.png',null,'','WhatsApp','published',0),
   ('sc-2','Nihal & Ananya','Anniversary Special Reel',5,'Baboi ah clarity yekda... Super Bro... Pichi lepav!','review2.png',null,'','WhatsApp','published',1),
   ('sc-3','Bhargav & Family','First Event Reel',5,'Super Bhargav... Excellent... Nak ela kavalanukunnano ala vachindi!','review3.png',null,'','WhatsApp','published',2),
   ('sc-4','SnapStories Client','Event Reel Shoot',5,'Hard work pays off – another client crushing it with SnapStories! Chala satisfied!','review4.png',null,'','WhatsApp','published',3),
   ('sc-5','Range Rover Event Client','Car & Event Shoot',5,'Super andi... Chla baga chasaru... Thank you so much for the lovely feedback!','review5.png',null,'','WhatsApp','published',4),
   ('t-1','Priya & Rohan Mehta','Udaipur Palace Wedding',5,'Snap Stories was the best decision of our entire wedding! Aarav delivered our viral entrance reel in under 12 hours while our guests were still at the reception. It got 1.5 million views on Instagram within 2 days!',null,'https://www.instagram.com/reel/DaxnbhEzfAb/?igsh=MW1mM2wydDM3cWJqcg==','Udaipur','Original site (unverified)','draft',5),
   ('t-2','Vikramaditya Kapoor','Annual Tech Conclave 2026',5,'We needed a high-impact corporate reel maker who could capture our keynote energy. Snap Stories creator Vikram arrived on time with top-tier FPV gear and delivered 3 master reels that elevated our brand presence immensely.',null,null,'Bengaluru','Original site (unverified)','draft',6),
   ('t-3','Anushka & Dev','Roka Ceremony',5,'Super seamless booking system! Selected date, time slot, creator Riya, paid advance online, and everything was handled like clockwork. The reels were so cinematic and romantic!',null,'https://www.instagram.com/reel/DaxnbhEzfAb/?igsh=MW1mM2wydDM3cWJqcg==','Delhi NCR','Original site (unverified)','draft',7)
   on conflict (legacy_key) do nothing;
  insert into public.packages(legacy_key,title,category,price,duration,reel_count,inclusions,featured,available,booking_only,image,badge,status,display_order) values
   ('pkg-1','Wedding Reel Deluxe','Wedding',19999,'8 Hours Full Event Coverage',3,array['3x 4K Master Instagram Reels (45-60s)','Drone Aerial Entry & Vows Coverage','Trending Audio & Voiceover Sync','Raw Footage AirDrop On-Site','Guaranteed 24-Hour Express Delivery']::text[],true,true,false,'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80','Most Popular','published',0),
   ('pkg-2','Engagement & Roka Magic','Engagement',12999,'4 Hours Ring Ceremony Coverage',2,array['2x Aesthetic Ultra-HD Reels','Slow-Motion Ring Exchange & Reactions','Custom Color Preset Applied','Next-Day Reel Release']::text[],false,true,false,'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80','Best Value','published',1),
   ('pkg-3','Haldi & Mehendi Color Blast','Haldi',14999,'4 Hours Fun & Flowers Coverage',2,array['2x High-Energy Beat Synced Reels','Macro Shot Mehendi Details & Flower Shower','Express Edit within 18 Hours']::text[],false,true,false,'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80','Trending','published',2),
   ('pkg-5','Luxury Birthday Bash','Birthday',11999,'3 Hours Evening Party',1,array['1x High-Energy Party Hype Reel','Cake Cutting & Slow-Mo Cheers','24-Hour Express Edit']::text[],false,true,false,'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=800&q=80','','published',3),
   ('pkg-6','Temple Event & Seva Reel','Other',9999,'4 Hours Sacred Event Coverage',1,array['1x Devotional High-Definition Reel','Soothing Ambient Audio & Chants','4K Resolution Deliverable']::text[],false,true,false,'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?auto=format&fit=crop&w=800&q=80','','published',4),
   ('pkg-8','Baby Shower & Gender Reveal','Baby Shower',11999,'3 Hours Celebration Coverage',1,array['1x Emotionally Touched Reel','Custom Soft Color Grading','24-Hour Delivery']::text[],false,true,false,'https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=800&q=80','','published',5),
   ('booking-0-0','4 Hours Express','Wedding',19999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',100),
   ('booking-0-1','8 Hours Full Day','Wedding',19999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',101),
   ('booking-0-2','12 Hours Grand Production','Wedding',19999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',102),
   ('booking-1-0','4 Hours Express','Engagement',12999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',110),
   ('booking-1-1','8 Hours Full Day','Engagement',12999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',111),
   ('booking-1-2','12 Hours Grand Production','Engagement',12999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',112),
   ('booking-2-0','4 Hours Express','Reception',17999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',120),
   ('booking-2-1','8 Hours Full Day','Reception',17999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',121),
   ('booking-2-2','12 Hours Grand Production','Reception',17999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',122),
   ('booking-3-0','4 Hours Express','Haldi',14999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',130),
   ('booking-3-1','8 Hours Full Day','Haldi',14999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',131),
   ('booking-3-2','12 Hours Grand Production','Haldi',14999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',132),
   ('booking-4-0','4 Hours Express','Mehendi',14999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',140),
   ('booking-4-1','8 Hours Full Day','Mehendi',14999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',141),
   ('booking-4-2','12 Hours Grand Production','Mehendi',14999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',142),
   ('booking-5-0','4 Hours Express','Birthday',11999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',150),
   ('booking-5-1','8 Hours Full Day','Birthday',11999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',151),
   ('booking-5-2','12 Hours Grand Production','Birthday',11999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',152),
   ('booking-6-0','4 Hours Express','Anniversary',12999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',160),
   ('booking-6-1','8 Hours Full Day','Anniversary',12999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',161),
   ('booking-6-2','12 Hours Grand Production','Anniversary',12999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',162),
   ('booking-7-0','4 Hours Express','Baby Shower',11999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',170),
   ('booking-7-1','8 Hours Full Day','Baby Shower',11999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',171),
   ('booking-7-2','12 Hours Grand Production','Baby Shower',11999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',172),
   ('booking-8-0','4 Hours Express','Housewarming',10999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',180),
   ('booking-8-1','8 Hours Full Day','Housewarming',10999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',181),
   ('booking-8-2','12 Hours Grand Production','Housewarming',10999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',182),
   ('booking-9-0','4 Hours Express','Corporate Event',15999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',190),
   ('booking-9-1','8 Hours Full Day','Corporate Event',15999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',191),
   ('booking-9-2','12 Hours Grand Production','Corporate Event',15999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',192),
   ('booking-10-0','4 Hours Express','Product Shoot',16999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',200),
   ('booking-10-1','8 Hours Full Day','Product Shoot',16999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',201),
   ('booking-10-2','12 Hours Grand Production','Product Shoot',16999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',202),
   ('booking-11-0','4 Hours Express','Fashion Shoot',14999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',210),
   ('booking-11-1','8 Hours Full Day','Fashion Shoot',14999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',211),
   ('booking-11-2','12 Hours Grand Production','Fashion Shoot',14999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',212),
   ('booking-12-0','4 Hours Express','College Event',11999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',220),
   ('booking-12-1','8 Hours Full Day','College Event',11999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',221),
   ('booking-12-2','12 Hours Grand Production','College Event',11999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',222),
   ('booking-13-0','4 Hours Express','Pre-Wedding Shoot',16999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',230),
   ('booking-13-1','8 Hours Full Day','Pre-Wedding Shoot',16999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',231),
   ('booking-13-2','12 Hours Grand Production','Pre-Wedding Shoot',16999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',232),
   ('booking-14-0','4 Hours Express','Other',9999,'1x 4K Master Reel + Teaser',1,array['1x 4K Master Reel + Teaser']::text[],false,true,true,'','','published',240),
   ('booking-14-1','8 Hours Full Day','Other',9999,'3x 4K Master Reels + Raw Footages',3,array['3x 4K Master Reels + Raw Footages']::text[],false,true,true,'','','published',241),
   ('booking-14-2','12 Hours Grand Production','Other',9999,'5x 4K Reels + Drone Cinema',5,array['5x 4K Reels + Drone Cinema']::text[],false,true,true,'','','published',242)
   on conflict (legacy_key) do nothing;
  insert into public.faqs(legacy_key,category,question,answer,status,display_order) values
   ('faq-1','General','How is Snap Stories different from booking a traditional photographer?','Snap Stories is specifically tailored for short-form video content (Instagram Reels, YouTube Shorts, TikToks). Our creators bring specialized mobile and cinema gimbals, trending audio knowledge, viral camera transition techniques, and deliver color-graded 9:16 vertical reels within 12 to 24 hours—so you can post live while event hype is fresh!','published',0),
   ('faq-2','Booking & Slots','How do time slots work and can I book multiple slots?','We divide each day into 4 main slots: Morning (6AM-10AM), Afternoon (11AM-3PM), Evening (4PM-8PM), and Night (8PM-12AM). You can book a single slot or combine back-to-back slots for full-day coverage.','published',1),
   ('faq-3','Delivery','When will I receive my completed Instagram Reels?','All our creators guarantee express delivery between 12 to 24 hours after the event slot completes. Many creators also provide same-day sneak peeks on-site via AirDrop or direct link transfer.','published',2),
   ('faq-4','Equipment','What equipment do Snap Stories Reel Creators use?','APPLE Iphone 17 PRO MAX, Ipad MINI ','published',3),
   ('faq-5','Payments','How does payment work?','The booking form prepares a WhatsApp request. Our team will confirm availability and share payment details for the 25% advance. The remaining balance is due after the creator arrives.','published',4)
   on conflict (legacy_key) do nothing;
  insert into public.service_locations(legacy_key,name,booking_available,status,display_order) values
   ('city-0','Kakinada',true,'published',0),
   ('city-1','Vijayawada',true,'published',1),
   ('city-2','Visakhapatnam',true,'published',2),
   ('city-3','Guntur',true,'published',3),
   ('city-4','Ongole',true,'published',4),
   ('city-5','Nellore',true,'published',5),
   ('city-6','Anantapur',true,'published',6),
   ('city-7','Tirupati',true,'published',7),
   ('city-8','Hyderabad',true,'published',8),
   ('city-9','Bengaluru',false,'published',9),
   ('city-10','Chennai',false,'published',10),
   ('city-11','Kochi',false,'published',11),
   ('city-12','Mysuru',false,'published',12),
   ('city-13','Coimbatore',false,'published',13),
   ('city-14','Thiruvananthapuram',false,'published',14),
   ('city-15','Madurai',false,'published',15),
   ('city-16','Mangaluru',false,'published',16)
   on conflict (legacy_key) do nothing;
  insert into public.site_settings(legacy_key,key,value,status,display_order) values
   ('setting-cms_enabled','cms_enabled','false','published',0),
   ('setting-contact_number','contact_number','"+918247432669"','published',1),
   ('setting-whatsapp_number','whatsapp_number','"918247432669"','published',2),
   ('setting-instagram_url','instagram_url','"https://www.instagram.com/snaps._.stories/"','published',3),
   ('setting-social_links','social_links','{}','published',4),
   ('setting-contact_email','contact_email','"bhargav@snapstories.in"','published',5),
   ('setting-announcement','announcement','""','published',6)
   on conflict (legacy_key) do nothing;
end $$;
commit;
