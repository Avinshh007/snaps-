export type Role = 'owner' | 'content_editor';
export type Section = 'overview' | 'media_library' | 'homepage_reels' | 'monthly_albums' | 'portfolio' | 'reviews' | 'packages' | 'faqs' | 'service_locations' | 'offers' | 'site_settings' | 'profiles' | 'activity_logs';
export const nav: { id: Section; label: string; owner?: boolean; description: string }[] = [
  { id: 'overview', label: 'Overview', description: 'Your website at a glance.' },
  { id: 'media_library', label: 'Media Library', description: 'Upload a reel once and share it across the site.' },
  { id: 'homepage_reels', label: 'Homepage Reels', description: 'Choose and arrange the reels in the curved homepage gallery.' },
  { id: 'monthly_albums', label: 'Monthly Gallery', description: 'Create monthly albums and manage their highlights.' },
  { id: 'portfolio', label: 'Portfolio', description: 'Choose which library reels are shown in the main portfolio.' },
  { id: 'reviews', label: 'Customer Reviews', description: 'Publish real customer reviews and photos shared with permission.' },
  { id: 'packages', label: 'Packages', description: 'Keep the public package cards and booking choices up to date.' },
  { id: 'faqs', label: 'FAQs', description: 'Edit answers to common customer questions.' },
  { id: 'service_locations', label: 'Service Locations', description: 'Manage the locations shown to customers.' },
  { id: 'offers', label: 'Offers', description: 'Publish an offer now or schedule when it will be visible.' },
  { id: 'site_settings', label: 'Website Settings', description: 'Manage business contact details and announcements.', owner: true },
  { id: 'profiles', label: 'User Management', description: 'Assign roles to existing Supabase users and revoke access.', owner: true },
  { id: 'activity_logs', owner: true, label: 'Activity History', description: 'Review changes made by the team.' },
];

export const categories = ['Weddings', 'Birthdays', 'Engagements', 'Pre-wedding', 'Corporate events', 'Car deliveries', 'Other events'];
export const statuses = ['draft', 'published', 'archived'] as const;
export type Status = typeof statuses[number];
export type Row = { id: string; [key: string]: unknown };
export type Field = { key: string; label: string; type?: 'long' | 'number' | 'boolean' | 'date' | 'datetime' | 'month' | 'list' | 'media' | 'image' | 'choices' | 'tel' | 'url'; required?: boolean; values?: string[]; min?: number; max?: number; help?: string };
export const titleField = (label = 'Title'): Field => ({ key: 'title', label, required: true });
export const descField = (label = 'Description', required = false): Field => ({ key: 'description', label, type: 'long', required });
export const orderField: Field = { key: 'display_order', label: 'Display order', type: 'number', min: 0, max: 1000000 };
export const statusField: Field = { key: 'status', label: 'Publishing status', type: 'choices', required: true, values: [...statuses], help: 'Drafts are private. Archive to remove an item without deleting it.' };

type Table = { fields: Field[]; singular: string; labelKey: string };
export const tables: Partial<Record<Section | 'album_reels', Table>> = {
  media_library: { singular: 'media details', labelKey: 'title', fields: [titleField(), { key: 'category', label: 'Event category', type: 'choices', values: categories, required: true }, { key: 'event_date', label: 'Event date', type: 'date' }, descField(), { key: 'thumbnail_id', label: 'Custom thumbnail', type: 'image' }] },
  homepage_reels: { singular: 'homepage reel', labelKey: 'media_id', fields: [{ key: 'media_id', label: 'Reel from Media Library', type: 'media', required: true }] },
  monthly_albums: { singular: 'album', labelKey: 'title', fields: [{ key: 'month', label: 'Month and year (India)', type: 'month', required: true }, titleField('Album title'), descField()] },
  album_reels: { singular: 'album reel', labelKey: 'media_id', fields: [{ key: 'media_id', label: 'Reel from Media Library', type: 'media', required: true }] },
  reviews: { singular: 'review', labelKey: 'customer_name', fields: [{ key: 'customer_name', label: 'Customer name', required: true }, { key: 'event_type', label: 'Event type', required: true }, { key: 'rating', label: 'Star rating', type: 'number', min: 1, max: 5, required: true }, descField('Customer review', true), { key: 'city', label: 'City' }, { key: 'photo_consent', label: 'I have the customer’s permission to publish this photo', type: 'boolean' }, { key: 'photo_id', label: 'Customer photo from Media Library', type: 'image' }] },
  packages: { singular: 'package', labelKey: 'title', fields: [titleField('Package name'), { key: 'category', label: 'Booking event category', type: 'choices', required: true }, { key: 'price', label: 'Price in ₹', type: 'number', min: 0, help: 'Leave blank to keep this package quote-based.' }, { key: 'duration', label: 'Coverage duration', required: true }, { key: 'reel_count', label: 'Number of reels', type: 'number', min: 0 }, { key: 'inclusions', label: 'Package inclusions (one per line)', type: 'list' }, { key: 'badge', label: 'Badge text' }, { key: 'image', label: 'Card image URL', type: 'url' }, { key: 'featured', label: 'Featured package', type: 'boolean' }, { key: 'available', label: 'Available to book', type: 'boolean' }, { key: 'booking_only', label: 'Only show in the booking form (not on package cards)', type: 'boolean' }] },
  faqs: { singular: 'FAQ', labelKey: 'question', fields: [{ key: 'question', label: 'Question', required: true }, { key: 'answer', label: 'Answer', type: 'long', required: true }, { key: 'category', label: 'Category', required: true }] },
  service_locations: { singular: 'service location', labelKey: 'name', fields: [{ key: 'name', label: 'Location name', required: true }, { key: 'booking_available', label: 'Available in the booking form', type: 'boolean' }] },
  offers: { singular: 'offer', labelKey: 'title', fields: [titleField(), descField('Offer details', true), { key: 'starts_at', label: 'Starts at (your device time)', type: 'datetime' }, { key: 'ends_at', label: 'Ends at (your device time)', type: 'datetime' }] },
};
export const settings = [
  ['contact_number', 'Contact number', 'tel'],
  ['whatsapp_number', 'WhatsApp number (include country code)', 'tel'],
  ['contact_email', 'Contact email', 'text'],
  ['instagram_url', 'Instagram link', 'url'],
  ['social_links', 'Additional social links (one per line: Label | https://...)', 'links'],
  ['announcement', 'Website announcement', 'long'],
] as const;
