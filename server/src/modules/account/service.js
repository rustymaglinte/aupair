import { lockPassword } from './reauth.js';

export function createAccountService({ auth, db, mail, authService }) {
  return {
    /**
     * Sets a new password if `hash` is still the current one. The database then ends every
     * session and reset link (migration 0003), so this browser signs in again with it.
     */
    async changePassword(user, newPassword, hash, headers) {
      // Hashed before the transaction: it holds a connection while it runs.
      const next = await (await auth.$context).password.hash(newPassword);
      await db.transaction().execute(async (trx) => {
        await lockPassword(trx, user.id, hash);
        await trx.updateTable('account').set({ password: next, updatedAt: new Date() })
          .where('userId', '=', user.id).where('providerId', '=', 'credential').execute();
      });
      mail.passwordChanged(user);
      return authService.signIn({ email: user.email, password: newPassword }, headers);
    },
  };
}
