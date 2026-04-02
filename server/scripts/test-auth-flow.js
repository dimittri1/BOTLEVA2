import bcrypt from "bcryptjs";

function getApiBaseUrl() {
  const configured = String(process.env.BOTLEVA_BASE_URL || "").trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const port = Number(process.env.PORT || 3000);
  return `http://127.0.0.1:${port}/api`;
}

async function postJson(path, body) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
  });

  const payload = await response.json();
  return {
    status: response.status,
    payload,
  };
}

async function dbQuery(spec) {
  return postJson("/db/query", spec);
}

async function invokeFunction(name, body) {
  return postJson(`/functions/${name}`, body);
}

function assertStatus(result, expectedStatus, message) {
  if (result.status !== expectedStatus) {
    throw new Error(
      `${message}: esperado ${expectedStatus}, recebido ${result.status} (${JSON.stringify(result.payload)})`,
    );
  }
}

async function main() {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const initialEmail = `teste.auth.${suffix}@botleva.local`;
  const updatedEmail = `teste.auth.updated.${suffix}@botleva.local`;
  const initialPassword = `Inicial!${suffix}`;
  const selfChangedPassword = `Usuario!${suffix}`;
  const adminResetPassword = `Admin!${suffix}`;
  const passwordHash = bcrypt.hashSync(initialPassword, bcrypt.genSaltSync(10));

  let userId = null;

  try {
    const createResult = await dbQuery({
      table: "usuarios",
      action: "insert",
      values: [
        {
          nome: "Teste Auth Flow",
          email: initialEmail,
          tipo: "usuario",
          ativo: true,
          empresa: "BotLeva QA",
          senha_hash: passwordHash,
        },
      ],
      returning: true,
    });

    assertStatus(createResult, 200, "Falha ao criar utilizador de teste");
    userId = createResult.payload?.data?.[0]?.id || null;

    if (!userId) {
      throw new Error("O utilizador de teste foi criado sem ID retornado");
    }

    const loginInitial = await invokeFunction("auth-login", {
      email: initialEmail,
      password: initialPassword,
    });
    assertStatus(loginInitial, 200, "Falha no login inicial");

    const selfChange = await invokeFunction("change-password", {
      userId,
      currentPassword: initialPassword,
      newPassword: selfChangedPassword,
      adminReset: false,
    });
    assertStatus(selfChange, 200, "Falha na troca de senha do utilizador");

    const loginAfterSelfChange = await invokeFunction("auth-login", {
      email: initialEmail,
      password: selfChangedPassword,
    });
    assertStatus(loginAfterSelfChange, 200, "Falha no login apos troca de senha do utilizador");

    const updateResult = await dbQuery({
      table: "usuarios",
      action: "update",
      values: {
        nome: "Teste Auth Flow Atualizado",
        email: updatedEmail,
        empresa: "BotLeva QA Atualizado",
        atualizado_em: new Date().toISOString(),
      },
      filters: [{ operator: "eq", column: "id", value: userId }],
      returning: true,
    });
    assertStatus(updateResult, 200, "Falha ao atualizar o utilizador");

    const readUpdated = await dbQuery({
      table: "usuarios",
      action: "select",
      select: "id, nome, email, tipo, ativo, empresa",
      filters: [{ operator: "eq", column: "id", value: userId }],
      limit: 1,
    });
    assertStatus(readUpdated, 200, "Falha ao ler o utilizador atualizado");

    const loginWithUpdatedEmail = await invokeFunction("auth-login", {
      email: updatedEmail,
      password: selfChangedPassword,
    });
    assertStatus(loginWithUpdatedEmail, 200, "Falha no login com email atualizado");

    const adminReset = await invokeFunction("change-password", {
      userId,
      newPassword: adminResetPassword,
      adminReset: true,
    });
    assertStatus(adminReset, 200, "Falha no reset de senha pelo administrador");

    const loginAfterAdminReset = await invokeFunction("auth-login", {
      email: updatedEmail,
      password: adminResetPassword,
    });
    assertStatus(loginAfterAdminReset, 200, "Falha no login apos reset de senha pelo administrador");

    const deactivateResult = await dbQuery({
      table: "usuarios",
      action: "update",
      values: {
        ativo: false,
        atualizado_em: new Date().toISOString(),
      },
      filters: [{ operator: "eq", column: "id", value: userId }],
      returning: true,
    });
    assertStatus(deactivateResult, 200, "Falha ao desativar o utilizador");

    const inactiveLogin = await invokeFunction("auth-login", {
      email: updatedEmail,
      password: adminResetPassword,
    });
    assertStatus(inactiveLogin, 401, "Login de utilizador inativo deveria falhar");

    console.log(
      JSON.stringify(
        {
          ok: true,
          userId,
          steps: {
            create: createResult.status,
            loginInitial: loginInitial.status,
            selfChange: selfChange.status,
            loginAfterSelfChange: loginAfterSelfChange.status,
            update: updateResult.status,
            readUpdated: readUpdated.status,
            loginWithUpdatedEmail: loginWithUpdatedEmail.status,
            adminReset: adminReset.status,
            loginAfterAdminReset: loginAfterAdminReset.status,
            deactivate: deactivateResult.status,
            inactiveLogin: inactiveLogin.status,
          },
        },
        null,
        2,
      ),
    );
  } finally {
    if (userId) {
      await dbQuery({
        table: "usuarios",
        action: "delete",
        filters: [{ operator: "eq", column: "id", value: userId }],
        returning: true,
      }).catch(() => null);
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
