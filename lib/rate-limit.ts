import { getFirestore } from './firebase-admin';

const DAILY_LIMIT = 15;

export async function checkAndIncrementRateLimit(uid: string): Promise<{ allowed: boolean; remaining: number }> {
  const today = new Date().toISOString().split('T')[0];
  const db = getFirestore();
  const ref = db.collection('users').doc(uid);

  const result = await db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    const data = doc.data();

    let count = 0;
    if (doc.exists && data?.daily_calls?.reset_date === today) {
      count = data.daily_calls.count ?? 0;
    }

    if (count >= DAILY_LIMIT) {
      return { allowed: false, remaining: 0 };
    }

    tx.set(ref, {
      uid,
      daily_calls: {
        count: count + 1,
        reset_date: today,
      },
    }, { merge: true });

    return { allowed: true, remaining: DAILY_LIMIT - count - 1 };
  });

  return result;
}

export async function getRateLimitStatus(uid: string): Promise<{ count: number; limit: number; remaining: number }> {
  const today = new Date().toISOString().split('T')[0];
  const db = getFirestore();
  const ref = db.collection('users').doc(uid);
  const doc = await ref.get();
  const data = doc.data();

  let count = 0;
  if (doc.exists && data?.daily_calls?.reset_date === today) {
    count = data.daily_calls.count ?? 0;
  }

  return { count, limit: DAILY_LIMIT, remaining: Math.max(0, DAILY_LIMIT - count) };
}
