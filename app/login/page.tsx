      // 2. ADMIN, TEACHER, STUDENT: Sign in with Username + Password via RPC
      const { data: rpcRes, error: rpcErr } = await supabase.rpc(
        "zamora_portal_login",
        {
          p_role: role,
          p_identifier: cleanId,
          p_password: cleanPass,
        }
      );

      if (rpcErr) {
        throw new Error(`Authentication service error: ${rpcErr.message}`);
      }

      if (rpcRes && rpcRes.ok) {
        await saveSessionAndGo(
          role,
          rpcRes.record as Record<string, unknown>,
          null
        );
        return;
      }

      // If username resolved to an internal auth_email in login_credentials or user_login_accounts
      if (rpcRes && rpcRes.try_auth_email) {
        const { data: authData, error: authErr } =
          await supabase.auth.signInWithPassword({
            email: String(rpcRes.try_auth_email),
            password: cleanPass,
          });

        if (!authErr && authData.user) {
          await saveSessionAndGo(
            role,
            {
              id: authData.user.id,
              email: authData.user.email,
              username: cleanId,
              institution_id: rpcRes.institution_id ?? null,
            },
            authData.user.id
          );
          return;
        }
      }

      throw new Error(
        `Invalid ${activeRole.label} username or password. Please check and try again.`
      );
