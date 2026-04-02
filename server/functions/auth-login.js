import bcrypt from "bcryptjs";
import { createInternalClient } from "../lib/internal-client.js";

function maskEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const atIndex = normalized.indexOf("@");
  if (atIndex <= 1) {
    return normalized;
  }

  return `${normalized.slice(0, 2)}***${normalized.slice(atIndex)}`;
}

export async function authLogin(req, res) {
  try {
    const supabase = createInternalClient();
    const { email, password } = req.body || {};

    if (!email || !password) {
      console.warn("[auth-login] missing_credentials");
      return res.status(400).json({ error: "Email e senha são obrigatórios" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const { data: users, error } = await supabase
      .from("usuarios")
      .select("id, nome, email, senha_hash, tipo, empresa, ativo")
      .eq("email", normalizedEmail)
      .eq("ativo", true)
      .limit(1);

    if (error) {
      console.error("[auth-login] query_error", {
        email: maskEmail(normalizedEmail),
        error: error.message || "unknown",
      });
      return res.status(500).json({ error: error.message || "Erro interno do servidor" });
    }

    if (!users?.length) {
      console.warn("[auth-login] user_not_found", {
        email: maskEmail(normalizedEmail),
      });
      return res.status(401).json({ error: "Credenciais inválidas" });
    }

    const user = users[0];
    const passwordValid = user.senha_hash
      ? bcrypt.compareSync(password, user.senha_hash)
      : false;

    if (!passwordValid) {
      console.warn("[auth-login] invalid_password", {
        userId: user.id,
        email: maskEmail(normalizedEmail),
      });
      return res.status(401).json({ error: "Credenciais inválidas" });
    }

    const sessionData = {
      userId: user.id,
      email: user.email,
      tipo: user.tipo,
      timestamp: Date.now(),
    };

    const sessionToken = Buffer.from(JSON.stringify(sessionData)).toString("base64");
    console.info("[auth-login] success", {
      userId: user.id,
      email: maskEmail(normalizedEmail),
      tipo: user.tipo,
    });

    return res.json({
      user: {
        id: user.id,
        nome: user.nome,
        email: user.email,
        tipo: user.tipo,
        empresa: user.empresa,
        ativo: user.ativo,
      },
      session: {
        token: sessionToken,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      },
    });
  } catch (error) {
    console.error("[auth-login] unexpected_error", error);
    return res.status(500).json({ error: "Erro interno do servidor" });
  }
}
