# Development environment

This branch is the integration workspace for ongoing product development.

- Source of truth: this repository's `main` branch remains the release branch.
- Database: use the product's isolated Neon development branch only.
- Hosting: Vercel preview deployments are used for this branch.
- Secrets: set server credentials in Vercel environment variables; never commit local `.env` files.
- Before release: run the product's automated checks and verify tenant isolation, permissions, and database migrations.
