---
name: security-audit
description: Audits NIGHTFALL: Subject 7 (Vite + React + Three.js web game) for dependency vulnerabilities, XSS, unsafe localStorage/URL handling, secret leaks, and browser security hardening.
---

# Web Game Security Audit Skill

Use this skill to test and improve the security of this React + TypeScript + Three.js project before publishing to GitHub or hosting online.

## Security Audit Workflow
1. **Dependency Vulnerability Scan:**
   - Run `npm audit` and review any high/critical advisories in `package.json` / `package-lock.json`.
2. **Secret & Credential Scan:**
   - Search the workspace for accidentally committed API keys, tokens, `.env` files, or private URLs before pushing to GitHub.
3. **Client-Side & DOM Safety:**
   - Check for `dangerouslySetInnerHTML`, `eval`, `new Function`, or unvalidated URL/script injection.
   - Verify `localStorage` reads (e.g., `nf_progress` in `src/App.tsx`) validate and clamp parsed values safely.
   - Ensure any external asset loaders (`GLTFLoader`, texture URLs) only load from trusted local `public/` paths or vetted origins, never user-controlled URLs.
4. **Hosting & Header Hardening:**
   - Review `index.html` external links (Google Fonts) and recommend/configure `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy` headers for deployment (e.g., Netlify/GitHub Pages).
5. **Report & Fix:**
   - Summarize findings by severity (Critical / High / Medium / Low) with exact file paths and minimal, clean fixes.
