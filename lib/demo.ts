import type { DashboardData } from './types';
export const dentalDocuments = [
  { name: 'Our services', text: 'Bright Smile Dental is a fictional demo clinic. We offer dental checkups, professional cleaning, teeth whitening, fillings and dental implants. Treatment suitability is determined by a dentist during a consultation.' },
  { name: 'Price list', text: 'At Bright Smile Dental, a dental checkup costs $60, professional cleaning costs $90, teeth whitening starts at $250, and a filling starts at $120. Dental implant pricing requires a consultation. These are fictional demo prices.' },
  { name: 'Opening hours', text: 'Bright Smile Dental is open Monday to Friday from 9am to 6pm, and Saturday from 9am to 1pm. We are closed on Sundays. Our fictional clinic is at 24 Garden Avenue, Springfield.' },
  { name: 'Frequently asked questions', text: 'Bright Smile Dental welcomes new patients. Please bring a photo ID, insurance card and a list of current medications to your first visit. A routine first visit takes about 45 minutes. Parking is free behind the clinic.' },
  { name: 'Insurance information', text: 'Bright Smile Dental accepts the fictional SmileCare and DentalPlus insurance plans. Coverage and out-of-pocket costs must be confirmed with your insurer before treatment. We can provide an itemized estimate.' },
  { name: 'Booking policy', text: 'To request an appointment at Bright Smile Dental, leave your name, email and optional phone number. Our team will contact you to confirm availability. Please give at least 24 hours notice to cancel or reschedule. This demo does not make real appointments.' },
];
export const demoData: DashboardData = {
  demo: true, workspace: { id: 'demo', name: 'Bright Smile Dental', plan: 'starter' },
  agent: { id: 'demo', name: 'Smile Assistant', welcome: 'Hi there! Welcome to Bright Smile Dental. How can I help you today?', tone: 'friendly', color: '#635bff', logo_url: '', instructions: 'Be concise and helpful. Offer to help request an appointment.', provider: 'openai', allowed_domains: [] },
  documents: dentalDocuments.map((d, i) => ({ id: `doc-${i}`, name: `${d.name}.txt`, status: 'ready', created_at: '2026-12-18T10:00:00Z', chunk_count: 1 })),
  usage: { messages: 68, documents: 6 },
  conversations: [
    { id: 'chat-1', title: 'Teeth whitening options', created_at: '2026-12-20T14:35:00Z', messages: [{ role: 'user', content: 'How much is teeth whitening?' }, { role: 'assistant', content: 'Teeth whitening starts at $250. Would you like our team to help you request a consultation?', sources: ['Price list'] }] },
    { id: 'chat-2', title: 'Saturday appointment', created_at: '2026-12-20T11:12:00Z', messages: [{ role: 'user', content: 'Are you open on Saturday?' }, { role: 'assistant', content: 'Yes! We are open on Saturdays from 9am to 1pm. Would you like to request an appointment?', sources: ['Opening hours'] }] },
    { id: 'chat-3', title: 'Insurance coverage', created_at: '2026-12-19T16:04:00Z', messages: [{ role: 'user', content: 'Do you accept SmileCare?' }, { role: 'assistant', content: 'We accept SmileCare. Please confirm your coverage with your insurer. Can I help with anything else?', sources: ['Insurance information'] }] },
  ],
  leads: [{ id: 'lead-1', name: 'Alex Morgan', email: 'alex@example.com', phone: '', created_at: '2026-12-20T14:38:00Z' }, { id: 'lead-2', name: 'Jamie Taylor', email: 'jamie@example.com', phone: '', created_at: '2026-12-19T16:06:00Z' }],
};
export function demoAnswer(question: string) {
  const words = question.toLowerCase().match(/[a-z]{3,}/g)?.filter(w => !['the','what','how','are','you','your','can','does','have','with','for','please','much'].includes(w)) || [];
  const ranked = dentalDocuments.map(d => ({ ...d, score: words.filter(w => d.text.toLowerCase().includes(w)).length })).sort((a,b) => b.score-a.score);
  if (!ranked[0]?.score) return { answer: "I don't have that information in the clinic's documents. Would you like to leave your details so the team can help?", sources: [] as string[] };
  return { answer: ranked[0].text + ' Would you like help requesting an appointment?', sources: [ranked[0].name] };
}
