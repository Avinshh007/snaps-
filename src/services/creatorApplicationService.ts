import { WhatsAppService } from './whatsappService';

export const deviceRequirement = import.meta.env.VITE_CREATOR_DEVICE_REQUIREMENT?.trim() || 'iPhone 15 or newer';

export function creatorApplicationUrl(data: FormData, phone?: string) {
  const fields = [
    ['Name', 'name'], ['Mobile', 'mobile'], ['Email', 'email'], ['City', 'city'],
    ['Device', 'device'], ['Experience', 'experience'], ['Instagram', 'instagram'],
    ['Portfolio', 'portfolio'], ['Availability', 'availability'], ['Additional information', 'notes'],
  ];
  const lines = fields.map(([label, field]) => {
    const value = String(data.get(field) ?? '').trim();
    return label + ': ' + (value || 'Not provided');
  });
  return WhatsAppService.buildUrl(['SNAP STORIES — CREATOR APPLICATION', '', ...lines].join('\n'), phone);
}
