let cachedApp = null;
let dbChecked = false;

export default async function handler(req, res) {
  try {
    if (!cachedApp) {
      // Static string literals inside import() are traced by @vercel/nft at build time
      await Promise.all([
        import('express'),
        import('cors'),
        import('dotenv'),
        import('bcryptjs'),
        import('jsonwebtoken'),
        import('mysql2/promise'),
        import('google-auth-library')
      ]);

      const [{ validateSecurityConfig }, { default: app }, { testConnection }] = await Promise.all([
        import('../server/src/config/security.js'),
        import('../server/src/app.js'),
        import('../server/src/config/db.js')
      ]);

      // Menolak jalan di produksi bila JWT_SECRET kosong atau memakai nilai default
      validateSecurityConfig();

      cachedApp = app;
      if (!dbChecked) {
        dbChecked = true;
        await testConnection().catch(() => {});
      }
    }
    return cachedApp(req, res);
  } catch (err) {
    console.error('[Vercel API Handler Error]:', err.message);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: false,
        message: 'Konfigurasi atau layanan server sedang mengalami gangguan.'
      })
    );
  }
}
