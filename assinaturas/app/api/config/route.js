export const dynamic = 'force-dynamic';
export const GET = () => Response.json({
  turnstile: (process.env.TURNSTILE_SECRET_KEY && process.env.TURNSTILE_SITE_KEY) || null,
});
