import type { IncomingMessage, ServerResponse } from 'node:http';
import { validProfile, type FarmerProfile } from '../shared/branding.ts';
import { candidateLines, pickFarmLine, farmLineSchema, farmLineInstructions } from '../shared/farmLine.ts';
import { createClient } from '@supabase/supabase-js';
import { bodyOf } from './analyze.ts';

// Turns the model's raw reply into a safe index: anything unusable falls back to 0; null when there is nothing to pick.
export function safeIndex(profile: FarmerProfile, raw: string): number | null {
  let choice: unknown;
  try { choice = (JSON.parse(raw) as { index?: unknown } | null)?.index; } catch { choice = undefined; }
  const line = pickFarmLine(profile, typeof choice === 'number' ? choice : undefined);
  return line ? candidateLines(profile).findIndex(c => c.text === line.text) : null;
}
export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
  const send = (status: number, data: unknown) => { res.statusCode = status; res.end(JSON.stringify(data)); };
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(405, { error: 'Use POST to pick a farm line.' }); }
  if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Send the profile as JSON.' });
  if (process.env.VERCEL_GIT_COMMIT_REF !== 'dev') {
    const token = /^Bearer (\S+)$/.exec(String(req.headers.authorization || ''))?.[1];
    if (!token) return send(401, { error: 'Sign in to choose a farm line.' });
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return send(503, { error: '[DEV] Account verification is not configured yet.' });
    try {
      const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (...args) => fetch(...args) } });
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user || data.user.is_anonymous) return send(401, { error: 'Please sign in again.' });
    } catch { return send(503, { error: 'Account verification is unavailable. Please try again.' }); }
  }
  let profile: FarmerProfile;
  try { profile = validProfile((await bodyOf(req) as { profile?: unknown })?.profile); }
  catch (error) { return send(400, { error: error instanceof SyntaxError ? 'The request could not be read.' : (error as Error).message }); }
  const lines = candidateLines(profile);
  if (!lines.length) return send(200, { index: 0 });
  if (!process.env.OPENAI_API_KEY) return send(503, { error: '[DEV] Farm line selection is not configured yet.' });
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', store: false, instructions: farmLineInstructions,
        input: [{ role: 'user', content: [{ type: 'input_text', text: lines.map((l, i) => `${i}: ${l.text}`).join('\n') }] }],
        max_output_tokens: 50, text: { format: { type: 'json_schema', name: 'farm_line', strict: true, schema: farmLineSchema } },
      }),
    });
    if (!response.ok) return send(response.status === 429 ? 429 : 502, { error: 'The farm line service is unavailable.' });
    const result = await response.json();
    if (result.status !== 'completed') return send(502, { error: 'The farm line choice was incomplete.' });
    const content = result.output?.flatMap((item: { content?: { type: string; text?: string }[] }) => item.content || []) || [];
    const text = content.filter((part: { type: string }) => part.type === 'output_text').map((part: { text: string }) => part.text).join('');
    return send(200, { index: safeIndex(profile, text) ?? 0 });
  } catch (error) {
    return send(502, { error: error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name) ? 'Choosing took too long.' : 'We could not choose a farm line.' });
  }
}
