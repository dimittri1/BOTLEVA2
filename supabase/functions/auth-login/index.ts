import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.1'
import bcrypt from 'https://esm.sh/bcryptjs@2.4.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface LoginRequest {
  email: string;
  password: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Initialize Supabase client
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

    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 405,
        }
      )
    }

    const { email, password }: LoginRequest = await req.json()

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: 'Email e senha são obrigatórios' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      )
    }

    // Normalize email to lowercase
    const normalizedEmail = email.toLowerCase().trim()

    console.log('Login attempt for email:', normalizedEmail)
    console.log('Password length received:', password.length)

    // Query the usuarios table to find the user
    const { data: users, error: queryError } = await supabaseAdmin
      .from('usuarios')
      .select('id, nome, email, senha_hash, tipo, empresa, ativo')
      .eq('email', normalizedEmail)
      .eq('ativo', true)
      .limit(1)

    if (queryError) {
      console.error('Database query error:', queryError)
      return new Response(
        JSON.stringify({ error: 'Erro interno do servidor' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      )
    }

    if (!users || users.length === 0) {
      console.log('User not found for email:', normalizedEmail)
      return new Response(
        JSON.stringify({ error: 'Credenciais inválidas' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 401,
        }
      )
    }

    const user = users[0]
    console.log('User found:', { id: user.id, email: user.email, tipo: user.tipo })
    console.log('Stored hash prefix:', user.senha_hash?.substring(0, 10))
    console.log('Hash length:', user.senha_hash?.length)

    // Verify password against bcrypt hash stored in database
    let passwordValid = false
    
    try {
      if (user.senha_hash) {
        // Use bcryptjs compare (async version for better compatibility)
        passwordValid = bcrypt.compareSync(password, user.senha_hash)
        console.log('Password comparison result:', passwordValid)
        
        // Debug: generate hash of received password to compare
        if (!passwordValid) {
          const testHash = bcrypt.hashSync(password, 10)
          console.log('Generated test hash for received password:', testHash.substring(0, 20) + '...')
        }
      } else {
        console.log('No password hash found for user')
      }
    } catch (hashError) {
      console.error('Error comparing password hash:', hashError)
      passwordValid = false
    }
    
    if (!passwordValid) {
      console.log('Invalid password for user:', normalizedEmail)
      return new Response(
        JSON.stringify({ error: 'Credenciais inválidas' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 401,
        }
      )
    }

    console.log('Password verified successfully for user:', normalizedEmail)

    // Create session token
    const sessionData = {
      userId: user.id,
      email: user.email,
      tipo: user.tipo,
      timestamp: Date.now()
    }

    const sessionToken = btoa(JSON.stringify(sessionData))

    // Return user data and session
    const responseData = {
      user: {
        id: user.id,
        nome: user.nome,
        email: user.email,
        tipo: user.tipo,
        empresa: user.empresa,
        ativo: user.ativo
      },
      session: {
        token: sessionToken,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
      }
    }

    console.log('Login successful for user:', user.email, 'Type:', user.tipo)

    return new Response(
      JSON.stringify(responseData),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('Login function error:', error)
    return new Response(
      JSON.stringify({ error: 'Erro interno do servidor' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})
