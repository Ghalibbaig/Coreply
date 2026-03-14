# COREPLY

COREPLY is a multi-tenant AI customer engagement platform with BYOK/BYOC support, unified inbox operations, agent builder workflows, outbound voice tooling, and SaaS billing controls.

## Primary Documentation
- Master reference: `docs/MASTER_DOCUMENTATION.md`

## Quick Start
### Frontend
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm install
npm run dev
```

### Backend
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm install
npm run dev
```

## Build Validation
```bash
cd "c:\Users\user\Downloads\GOOGLE APP\v 11"
npm run build

cd "c:\Users\user\Downloads\GOOGLE APP\v 11\server"
npm run build
```

## Notes
- Keep secrets in environment files only.
- Use Supabase migrations from `supabase/` to initialize or update schema.
- Treat `docs/MASTER_DOCUMENTATION.md` as the canonical project document.
