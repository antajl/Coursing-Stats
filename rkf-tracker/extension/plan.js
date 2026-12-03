// Freemium Plan & Entitlements Foundation (ES Module)
export const FREE_LIMITS = {
  maxActiveApps: 3,
  maxTrackedCompetitions: 3,
  telegramPush24x7: false,
  icsExport: true,
  printReceipt: true,
};

export async function getUserPlan() {
  try {
    const data = await chrome.storage.local.get(['cs_plan_tier', 'cs_plan_expires_at']);
    const tier = data.cs_plan_tier === 'pro' ? 'pro' : 'free';
    const expiresAt = Number(data.cs_plan_expires_at || 0);
    if (tier === 'pro' && (!expiresAt || expiresAt > Date.now())) {
      return { tier: 'pro', expiresAt };
    }
  } catch (_) {}
  return { tier: 'free', expiresAt: 0 };
}

export async function isProUser() {
  const plan = await getUserPlan();
  return plan.tier === 'pro';
}
