# Security and local deployment

- Never commit real API keys, secrets, .env files, databases or uploaded files.
- Generate a stable random signing key locally:
  `export SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"`.
  In development an unset key is generated per process; existing sessions
  are invalidated on restart. Production refuses missing/weak keys or debug mode.
- Set APP_ENV=production, DEBUG=false, and explicit CORS_ORIGINS for a deployment.
  Use HTTPS at your deployment boundary. The built-in local demo already
  configures a disposable random key.
- For Docker Compose, set SECRET_KEY and EDUVERSE_POSTGRES_PASSWORD (generate
  a URL-safe random password with the same Python command). Compose exposes
  only the local frontend/backend ports; database and Redis stay internal.
  Existing PostgreSQL volumes retain their original credentials. Rotate them
  securely rather than simply changing the environment variable.
- For the unified Docker image, pass SECRET_KEY and bind the port locally:
  `docker run --rm -e SECRET_KEY -p 127.0.0.1:8000:8000 eduverse-ai`.
- Do not upload sensitive documents to a public instance. Rendered previews and assets now require an authenticated document owner; use
  only synthetic data for public demos until a broader deployment review is complete.
- Old development values may remain in Git history. Rotate any deployed
  secrets that were previously committed or reused.
