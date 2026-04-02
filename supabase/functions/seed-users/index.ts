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

    // Create admin user
    const { data: adminUser, error: adminError } = await supabaseAdmin.auth.admin.createUser({
      email: 'andepitra@gmail.com',
      password: '1234d',
      email_confirm: true,
      user_metadata: {
        name: 'André Pitra',
        role: 'admin'
      }
    })

    if (adminError && adminError.message !== 'User already registered') {
      console.error('Error creating admin user:', adminError)
    }

    // Create regular user
    const { data: regularUser, error: regularError } = await supabaseAdmin.auth.admin.createUser({
      email: 'dldimi64@gmail.com',
      password: '1234d',
      email_confirm: true,
      user_metadata: {
        name: 'Usuário Teste',
        role: 'normal_user'
      }
    })

    if (regularError && regularError.message !== 'User already registered') {
      console.error('Error creating regular user:', regularError)
    }

    return new Response(
      JSON.stringify({
        message: 'Seed users created successfully',
        adminUser: adminUser?.user?.email,
        regularUser: regularUser?.user?.email
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )

  } catch (error: any) {
    console.error('Error in seed-users function:', error)
    return new Response(
      JSON.stringify({ error: error?.message || 'Unknown error' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    )
  }
})