import { createClient } from 'npm:@supabase/supabase-js@2'

export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
export const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' }
export const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: cors })

export async function userFrom(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
  const { data } = await admin().auth.getUser(token)
  return data.user
}
export const SHOTSTACK = () => `https://api.shotstack.io/edit/${Deno.env.get('SHOTSTACK_ENV') ?? 'stage'}`
export const shotstackHeaders = () => ({ 'x-api-key': Deno.env.get('SHOTSTACK_API_KEY')!, 'content-type': 'application/json' })
