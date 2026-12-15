const DEADLOCK = '40P01';
const TRIES = 3;

/**
 * Runs `work` in a transaction, and again if Postgres picked it to break a deadlock. Some
 * operations meet others whose lock order isn't ours to choose (Better Auth's password reset
 * deletes links and sessions before it sets the password): the retry starts after the other one
 * committed, and finds the state it left (a link gone, a password changed, an account deleted).
 */
export async function retryingTransaction(db, work, tries = TRIES) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await db.transaction().execute(work);
    } catch (error) {
      if ((error?.code ?? error?.cause?.code) !== DEADLOCK || attempt >= tries) throw error;
    }
  }
}
