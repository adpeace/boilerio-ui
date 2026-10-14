const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  const target = process.env.BOILERIO_DEV_API_URL;
  if (!target) {
    throw new Error('Set BOILERIO_DEV_API_URL in .env.development.local before starting the development server.');
  }

  app.use(
    '/api',
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathRewrite: {'^/api': ''},
    })
  );
};
