export type Agent = { id: string; name: string; welcome: string; tone: string; color: string; logo_url: string; instructions: string; provider: string; allowed_domains: string[] };
export type Document = { id: string; name: string; status: string; source_url?: string; created_at: string; error?: string; chunk_count: number };
export type Message = { role: string; content: string; sources?: string[]; created_at?: string };
export type Conversation = { id: string; title: string; created_at: string; messages: Message[] };
export type Lead = { id: string; name: string; email: string; phone: string; created_at: string };
export type DashboardData = { demo?: boolean; workspace: { id: string; name: string; plan: string }; agent: Agent; documents: Document[]; conversations: Conversation[]; leads: Lead[]; usage: { messages: number; documents: number }; subscription?: { status: string; cancel_at_period_end: boolean }; admin?: boolean };
export const PLANS = { free: { name: 'Free', messages: 100, documents: 5 }, starter: { name: 'Starter', messages: 2000, documents: 50 }, pro: { name: 'Pro', messages: 10000, documents: 200 } } as const;
