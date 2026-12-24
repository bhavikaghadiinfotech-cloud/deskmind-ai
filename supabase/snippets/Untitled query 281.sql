UPDATE public.agents
SET provider = 'gemini'
WHERE provider = 'openai';

ALTER TABLE public.agents
ALTER COLUMN provider SET DEFAULT 'gemini';