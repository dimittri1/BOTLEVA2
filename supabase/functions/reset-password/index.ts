import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.1'
import bcrypt from 'https://esm.sh/bcryptjs@2.4.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// This function resets admin password to a known value
// Should be removed or secured after initial setup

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

    // Generate fresh hash for password "admin123"
    const newPassword = 'admin123'
    const saltRounds = 10
    const newHash = bcrypt.hashSync(newPassword, saltRounds)
    
    console.log('Generated new hash for admin123:', newHash)
    console.log('Hash length:', newHash.length)
    
    // Verify the hash works
    const verifyResult = bcrypt.compareSync(newPassword, newHash)
    console.log('Verification of new hash:', verifyResult)

    // Update the admin user
    const { data, error } = await supabaseAdmin
      .from('usuarios')
      .update({ senha_hash: newHash })
      .eq('email', 'andrepitra@gmail.com')
      .select()

    if (error) {
      console.error('Update error:', error)
      return new Response(
        JSON.stringify({ error: 'Failed to update password', details: error }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      )
    }

    console.log('Password updated successfully for admin user')

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Password reset to admin123',
        newHash: newHash,
        verified: verifyResult
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('Reset password error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: String(error) }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})
