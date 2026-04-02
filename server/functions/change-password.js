import bcrypt from "bcryptjs";
import { createInternalClient } from "../lib/internal-client.js";

export async function changePassword(req, res) {
  try {
    const supabase = createInternalClient();
    const { userId, currentPassword, newPassword, adminReset } = req.body || {};

    if (!userId || !newPassword) {
      console.warn("[change-password] missing_fields", {
        userId: userId || null,
        adminReset: Boolean(adminReset),
      });
      return res
        .status(400)
        .json({ error: "userId e newPassword são obrigatórios" });
    }

    if (String(newPassword).length < 6) {
      console.warn("[change-password] invalid_new_password_length", {
        userId,
        adminReset: Boolean(adminReset),
      });
      return res
        .status(400)
        .json({ error: "A palavra-passe deve ter pelo menos 6 caracteres" });
    }

    const { data: user, error: userError } = await supabase
      .from("usuarios")
      .select("id, senha_hash")
      .eq("id", userId)
      .single();

    if (userError || !user) {
      console.warn("[change-password] user_not_found", {
        userId,
        adminReset: Boolean(adminReset),
      });
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    if (!adminReset && currentPassword) {
      const isValidPassword = bcrypt.compareSync(currentPassword, user.senha_hash);
      if (!isValidPassword) {
        console.warn("[change-password] invalid_current_password", {
          userId,
          adminReset: false,
        });
        return res.status(401).json({ error: "Senha atual incorreta" });
      }
    }

    const salt = bcrypt.genSaltSync(10);
    const newPasswordHash = bcrypt.hashSync(newPassword, salt);

    const { error: updateError } = await supabase
      .from("usuarios")
      .update({
        senha_hash: newPasswordHash,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updateError) {
      console.error("[change-password] update_error", {
        userId,
        adminReset: Boolean(adminReset),
        error: updateError.message || "unknown",
      });
      throw new Error(updateError.message || "Erro ao atualizar password");
    }

    console.info("[change-password] success", {
      userId,
      adminReset: Boolean(adminReset),
    });

    return res.json({
      success: true,
      message: "Palavra-passe alterada com sucesso",
    });
  } catch (error) {
    console.error("[change-password] unexpected_error", error);
    return res.status(500).json({ error: "Erro interno do servidor" });
  }
}
