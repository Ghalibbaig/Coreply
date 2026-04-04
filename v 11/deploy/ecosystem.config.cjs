module.exports = {
  apps: [
    {
      name: 'coreply-backend',
      script: 'dist/index.js',
      cwd: '/var/www/coreply/server',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      error_file: '/var/log/coreply/error.log',
      out_file: '/var/log/coreply/out.log',
      log_file: '/var/log/coreply/combined.log',
      time: true,
    },
  ],
};
