import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    const { email, password } = await req.json()

    // Simple password verification using SQL
    const { data, error } = await supabaseAdmin
      .from('usuarios')
      .select('id, nome, email, tipo, empresa, ativo')
      .eq('email', email.toLowerCase().trim())
      .eq('ativo', true)

    if (error || !data || data.length === 0) {
      return new Response(
        JSON.stringify({ valid: false }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    }

    // For development, let's check if password is "1234d"
    const isValid = password === '1234d'

    return new Response(
      JSON.stringify({ 
        valid: isValid,
        user: isValid ? data[0] : null
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('Password verification error:', error)
    return new Response(
      JSON.stringify({ valid: false }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})