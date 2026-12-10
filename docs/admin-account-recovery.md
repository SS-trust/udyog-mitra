# Administrator account recovery (staging)

Use this process only when the existing UdyogMitra administrator has lost access. It does not create a new administrator and does not modify member roles.

## Required owner-controlled GitHub Actions secrets

In the repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

- `ADMIN_RECOVERY_KEY`: a fresh, randomly generated secret with at least 40 characters.
- `ADMIN_RECOVERY_PASSWORD`: the new administrator password, at least 16 characters.

Do not put either value in workflow inputs, commit history, issue comments, chat, or screenshots. Use a password manager to generate and retain the new password. Keep the recovery key separate from the password.

The workflow also uses the existing staging environment secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Run the recovery

1. Open **Actions → Recover existing UdyogMitra administrator**.
2. Choose **Run workflow** on branch `main`.
3. Enter the existing administrator's 10-digit mobile number.
4. Type exactly `RESET_EXISTING_ADMIN` in the confirmation field.
5. Run the workflow and inspect its result. The workflow installs the recovery key on the staging Worker only for the recovery request, then removes it even if the reset step fails.
6. After a successful run, remove the two temporary repository secrets `ADMIN_RECOVERY_KEY` and `ADMIN_RECOVERY_PASSWORD`.
7. Sign in at https://staging.udyog-mitra.in using the existing administrator mobile and the new password. All prior sessions for that administrator are revoked.

## Safety properties

- The endpoint is disabled unless the temporary Worker secret exists.
- Only an already-approved account with an active administrator role can be reset.
- The recovery endpoint is rate limited.
- Passwords are hashed with the application's existing PBKDF2 password hasher; plaintext is not stored.
- The recovery event is recorded in the admin audit log.
- Existing sessions for the recovered administrator are deleted.
- No new admin is created and no role assignment is changed.

## Important

This workflow is scoped to the staging Worker `udyog-mitra-staging` and `staging.udyog-mitra.in`. Do not adapt it to production without a separate review and explicit approval. If the run fails after installing the Worker secret, check the final cleanup step in Actions and manually remove `ADMIN_RECOVERY_KEY` from the Worker secrets if cleanup did not complete.

Admin MFA remains a separate production security requirement.
