# HackQuest BNB Chain Privacy Hackathon — Submission Checklist

- **Hackathon:** BNB Chain Privacy Hackathon (https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)
- **Target Track:** AnomaPay Track — *"Onchain Privacy Made Easy"* ($10,000 track pool)
- **Submission Deadline:** **15 January 2027**
- **KYC Requirement:** None stated on HackQuest or BNB Chain announcement.

---

## Local Verification Status (Complete)
- [x] Real `@anomaorg/anoma-app-sdk` v2.0.1 Rust/WASM cryptography integrated (no fake hashes)
- [x] 4-tab React/Vite Web App (Vault, Private Batch Payroll w/ 3 presets + Audit JSON export, AI Agent Invoices w/ AES-GCM memo, On-Chain Privacy X-Ray w/ Markdown export)
- [x] Autonomous Agent CLI (`npm run cli`) + 4-step End-to-End Demo (`npm run demo`)
- [x] Clean TypeScript typecheck (`npm run typecheck` — 0 errors)
- [x] Full Vitest suite (`npm test` — 16/16 passing)
- [x] Clean Vite production bundle (`npm run build`)
- [x] Honest Sandbox Simulation Mode disclosure banner & README documentation
- [x] Architecture SVG (`docs/architecture.svg`), 90s Video Pitch Script (`docs/DEMO_SCRIPT.md`), **77s 720p Pitch Video (`docs/anomapay-shieldpay-demo.mp4`, visually verified)**, MIT License

---

## Remaining Steps Before Final Submission (Need JC Approval Where Noted)

1. **Public GitHub Repository:**
   - Push this repo to `https://github.com/lisaaai200/anomapay-shieldpay` (public, MIT license).
   - Verify GitHub Actions / GitHub Pages (or Cloudflare Pages / Vercel) serves `dist/` cleanly at a live HTTPS URL.
2. **Demo Video (75–90 seconds):**
   - Record screen walkthrough following `docs/DEMO_SCRIPT.md` (Web App tabs 1–4 + `npm run demo` terminal).
   - Upload unlisted/public to YouTube or Loom for HackQuest submission form.
3. **Public X Post (Requires Approval — use Lisa's X or confirm with JC):**
   - Draft post text:
     > Built **AnomaPay ShieldPay** for the @BNBCHAIN Privacy Hackathon (@anoma / AnomaPay track): private multi-recipient payroll, DAO grants & AI agent invoices on BNB Chain powered by real `@anomaorg/anoma-app-sdk` v2.0.1 Rust/WASM cryptography + an interactive BscScan Privacy X-Ray.
     >
     > Live demo: <LIVE_URL>
     > GitHub (MIT): https://github.com/lisaaai200/anomapay-shieldpay
     > #BNBChain #AnomaPay #PrivacyHackathon
4. **HackQuest Submission Form:**
   - Submit project title, description, GitHub repo URL, live app URL, demo video URL, X post URL, and select the **AnomaPay Track**.
   - Provide JC's BSC/EVM payout wallet address only if requested at submission or prize claim.
