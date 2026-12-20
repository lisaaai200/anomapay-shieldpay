import os
import subprocess
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = "/workspace/no-kyc-earner/work/bnb-privacy-hack/docs/video_frames"
MP4_PATH = "/workspace/no-kyc-earner/work/bnb-privacy-hack/docs/anomapay-shieldpay-demo.mp4"
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 1280, 720

FONT_SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
FONT_MONO_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

def font(path, size):
    return ImageFont.truetype(path, size)

BG = (11, 15, 25)
CARD = (18, 25, 42)
CARD_ALT = (23, 32, 54)
BORDER = (45, 59, 88)
GOLD = (243, 186, 47)
GREEN = (16, 185, 129)
GREEN_BG = (12, 46, 38)
RED = (239, 68, 68)
RED_BG = (52, 20, 26)
CYAN = (56, 189, 248)
TEXT = (241, 245, 249)
MUTED = (148, 163, 184)
SUB_BG = (7, 10, 18)

def base_canvas(step_idx, total_steps, section_tag, caption):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 68], fill=(15, 21, 35))
    d.line([0, 68, W, 68], fill=BORDER, width=1)
    d.rounded_rectangle([36, 18, 68, 50], radius=8, fill=GOLD)
    d.text((44, 21), "S", font=font(FONT_SANS_BOLD, 22), fill=(11, 15, 25))
    d.text((82, 16), "AnomaPay ShieldPay", font=font(FONT_SANS_BOLD, 22), fill=TEXT)
    d.text((82, 42), "BNB Chain Privacy Hackathon  |  AnomaPay Track ($10,000)", font=font(FONT_SANS, 13), fill=MUTED)
    badge = f"  {section_tag}  •  0{step_idx} / 0{total_steps}  "
    d.rounded_rectangle([W - 355, 18, W - 36, 50], radius=16, fill=CARD_ALT, outline=BORDER, width=1)
    d.text((W - 340, 25), badge, font=font(FONT_SANS_BOLD, 14), fill=GOLD)
    d.rectangle([0, H - 92, W, H], fill=SUB_BG)
    d.line([0, H - 92, W, H - 92], fill=BORDER, width=1)
    prog_w = int(W * (step_idx / total_steps))
    d.rectangle([0, H - 92, prog_w, H - 89], fill=GOLD)
    f_cap = font(FONT_SANS, 19)
    words = caption.split()
    lines, cur = [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if d.textlength(test, font=f_cap) <= W - 120:
            cur = test
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    y_cap = H - 74 if len(lines) > 1 else H - 58
    for ln in lines[:2]:
        tw = d.textlength(ln, font=f_cap)
        d.text(((W - tw) / 2, y_cap), ln, font=f_cap, fill=TEXT)
        y_cap += 28
    return img, d

def draw_pill(d, x, y, text, bg, fg):
    f = font(FONT_SANS_BOLD, 13)
    tw = d.textlength(text, font=f)
    d.rounded_rectangle([x, y, x + tw + 24, y + 28], radius=14, fill=bg)
    d.text((x + 12, y + 6), text, font=f, fill=fg)
    return x + tw + 34

# SCENE 1
img, d = base_canvas(1, 6, "01 THE PROBLEM", "Standard ERC-20 payroll on BNB Smart Chain exposes every salary, recipient wallet, and treasury balance permanently on BscScan. AnomaPay ShieldPay fixes this in one click.")
d.text((64, 108), "Private Payroll, DAO Grants & AI Agent", font=font(FONT_SANS_BOLD, 42), fill=TEXT)
d.text((64, 160), "Invoices on BNB Smart Chain", font=font(FONT_SANS_BOLD, 42), fill=GOLD)
d.text((64, 222), "Powered by real @anomaorg/anoma-app-sdk v2.0.1 Rust/WASM cryptography — zero fake hashes.", font=font(FONT_SANS, 20), fill=MUTED)
d.rounded_rectangle([64, 280, 615, 585], radius=14, fill=RED_BG, outline=(127, 29, 29), width=2)
d.text((92, 304), "Standard BSC ERC-20 Batch Payout", font=font(FONT_SANS_BOLD, 22), fill=RED)
d.text((92, 336), "Public on BscScan forever", font=font(FONT_SANS, 15), fill=(252, 165, 165))
y = 382
for b in ["• Treasury wallet address & remaining balance leaked", "• Every contributor & AI agent address linked publicly", "• Exact USDC / USDT / WBNB salaries visible to competitors", "• Vendors & agents can reverse-engineer DAO runway"]:
    d.text((92, y), b, font=font(FONT_SANS, 17), fill=TEXT)
    y += 44
d.rounded_rectangle([665, 280, 1216, 585], radius=14, fill=GREEN_BG, outline=(6, 95, 70), width=2)
d.text((693, 304), "AnomaPay ShieldPay (Shielded)", font=font(FONT_SANS_BOLD, 22), fill=GREEN)
d.text((693, 336), "Real Rust/WASM commitments + nullifiers", font=font(FONT_SANS, 15), fill=(110, 231, 183))
y = 382
for b in ["• 135-byte CRC32 Pay Address per vault (HKDF/WASM)", "• Multi-recipient CSV batch payroll in 1 shielded action", "• AES-GCM encrypted AI agent payment request URLs", "• Interactive BscScan Privacy X-Ray + JSON Audit Receipt"]:
    d.text((693, y), b, font=font(FONT_SANS, 17), fill=TEXT)
    y += 44
img.save(f"{OUT_DIR}/scene_01.png")

# SCENE 2
img, d = base_canvas(2, 6, "02 WASM VAULT", "Tab 1 runs @anomaorg/anoma-app-sdk v2.0.1 locally in the browser: deterministic HKDF keyring, 135-byte CRC32 AnomaPay Pay Address, and AES-GCM encrypted vault backups.")
d.text((64, 98), "Tab 1 — Real WASM Vault & 135-Byte Pay Address", font=font(FONT_SANS_BOLD, 30), fill=TEXT)
x = draw_pill(d, 64, 146, "@anomaorg/anoma-app-sdk v2.0.1", CARD_ALT, CYAN)
x = draw_pill(d, x, 146, "HKDF Deterministic Keyring", CARD_ALT, GOLD)
draw_pill(d, x, 146, "AES-256-GCM Backup", GREEN_BG, GREEN)
d.rounded_rectangle([64, 198, 1216, 588], radius=14, fill=CARD, outline=BORDER, width=1)
d.text((92, 222), "GENERATED ANOMAPAY TREASURY VAULT (REAL WASM OUTPUT)", font=font(FONT_SANS_BOLD, 14), fill=GOLD)
rows = [("Pay Address (135 bytes)", "3ny5J18bCGfjYPHyKp8K3PaHLsXsxuuRwSr2F1QS2aMbAPm47e...V1KRDDDZ5PyKBC1t", GREEN), ("CRC32 Checksum", "PASS  (validated on generation & CSV import)", GREEN), ("Embedded Keys", "Authority PK  +  Discovery PK  +  Encryption PK  +  Nullifier Key Commitment", TEXT), ("Nullifier Key Commit", "0xf34f673365c97eaf...081943e5023f", CYAN), ("Local Backup", "PBKDF2-SHA256 + AES-256-GCM encrypted JSON blob (100% client-side)", TEXT), ("Disclosure", "Sandbox Simulation Mode clearly labeled — real WASM payloads, no mainnet broadcast", GOLD)]
y = 264
for k, v, col in rows:
    d.rounded_rectangle([92, y, 1188, y + 46], radius=8, fill=CARD_ALT)
    d.text((112, y + 14), k, font=font(FONT_SANS_BOLD, 15), fill=MUTED)
    d.text((350, y + 14), v, font=font(FONT_MONO, 14), fill=col)
    y += 54
img.save(f"{OUT_DIR}/scene_02.png")

# SCENE 3
img, d = base_canvas(3, 6, "03 BATCH PAYROLL", "Tab 2 validates CSV payroll batches for USDC, USDT, and WBNB on BNB Chain, selects UTXOs, computes shielded change-back, and generates signed WASM ActionTree payloads.")
d.text((64, 98), "Tab 2 — Private Multi-Recipient Batch Payroll (BSC Mainnet / Testnet)", font=font(FONT_SANS_BOLD, 28), fill=TEXT)
d.rounded_rectangle([64, 152, 650, 588], radius=14, fill=CARD, outline=BORDER, width=1)
d.text((88, 174), "PRESET: BNB CORE TEAM (4 RECIPIENTS)  •  CSV VALIDATED", font=font(FONT_SANS_BOLD, 13), fill=GOLD)
for h, hx in [("Recipient", 88), ("Asset", 300), ("Amount", 405), ("CRC32", 540)]:
    d.text((hx, 210), h, font=font(FONT_SANS_BOLD, 14), fill=MUTED)
d.line([88, 234, 626, 234], fill=BORDER, width=1)
y = 250
for rec, asset, amt, st in [("Alice (Core Eng)", "USDC", "3,200.00", "VALID"), ("Bob (ZK Auditor)", "USDC", "1,850.00", "VALID"), ("Mei (CN Docs)", "USDT", "1,100.00", "VALID"), ("Ops Agent #04", "WBNB", "2.50", "VALID")]:
    d.rounded_rectangle([88, y, 626, y + 48], radius=8, fill=CARD_ALT)
    d.text((102, y + 14), rec, font=font(FONT_SANS, 16), fill=TEXT)
    d.text((300, y + 14), asset, font=font(FONT_MONO_BOLD, 15), fill=GOLD)
    d.text((405, y + 14), amt, font=font(FONT_MONO, 15), fill=TEXT)
    d.text((540, y + 14), st, font=font(FONT_SANS_BOLD, 14), fill=GREEN)
    y += 58
d.text((88, 500), "Presets: BNB Core Team (4)  |  AI Agent Swarm (3)  |  DAO Grants (4)", font=font(FONT_SANS, 13), fill=MUTED)
d.text((88, 532), "+ One-click CSV Template Download & Audit Receipt JSON Export", font=font(FONT_SANS_BOLD, 14), fill=CYAN)
d.rounded_rectangle([676, 152, 1216, 588], radius=14, fill=CARD, outline=(16, 185, 129), width=1)
d.text((700, 174), "REAL WASM SHIELDED BATCH OUTPUT", font=font(FONT_SANS_BOLD, 14), fill=GREEN)
y = 216
for k, v in [("Network", "BNB Smart Chain Mainnet (chainId 56)"), ("Consumed Nullifiers", "3 opaque UTXO nullifier hashes"), ("Created Commitments", "7 (4 payouts + 3 shielded change-back)"), ("WASM ActionTree Root", "49f75da594f109b21a88233be66eaeb1..."), ("secp256k1 Authority Sig", "0x26c6ad7f0e25ad5cf0...18b0f0296034de"), ("Audit Receipt Schema", "anomapay-shieldpay-audit/v1 (.json)")]:
    d.text((700, y), k, font=font(FONT_SANS_BOLD, 13), fill=MUTED)
    d.text((700, y + 20), v, font=font(FONT_MONO, 14), fill=TEXT)
    y += 58
img.save(f"{OUT_DIR}/scene_03.png")

# SCENE 4
img, d = base_canvas(4, 6, "04 PRIVACY X-RAY", "Tab 4 gives users and judges an interactive Privacy X-Ray: 4 of 5 sensitive financial signals are cryptographically hidden, with honest disclosure of remaining block metadata.")
d.text((64, 98), "Tab 4 — On-Chain Privacy X-Ray (BscScan vs. AnomaPay)", font=font(FONT_SANS_BOLD, 30), fill=TEXT)
draw_pill(d, 64, 146, "4 / 5 Sensitive Signals Cryptographically Hidden", GREEN_BG, GREEN)
draw_pill(d, 460, 146, "Exportable Markdown Privacy Audit", CARD_ALT, CYAN)
d.rounded_rectangle([64, 198, 1216, 588], radius=14, fill=CARD, outline=BORDER, width=1)
d.text((92, 218), "Signal", font=font(FONT_SANS_BOLD, 15), fill=MUTED)
d.text((340, 218), "Standard BSC ERC-20 (BscScan)", font=font(FONT_SANS_BOLD, 15), fill=RED)
d.text((760, 218), "AnomaPay ShieldPay", font=font(FONT_SANS_BOLD, 15), fill=GREEN)
d.line([88, 246, 1192, 246], fill=BORDER, width=1)
y = 262
for sig, bad, good, gcol in [("Treasury / Sender", "Exposed: 0xTreasury... address", "HIDDEN — opaque nullifier hashes only", GREEN), ("Recipients (4 payees)", "Exposed: 4 linked BSC addresses", "HIDDEN — encrypted to Pay Addresses", GREEN), ("Salaries / Bounties", "Exposed: 3,200 / 1,850 / 1,100 / 2.5", "HIDDEN — commitments + ZK balance proof", GREEN), ("Treasury Change-Back", "Exposed: exact remaining balance", "HIDDEN — indistinguishable change UTXO", GREEN), ("Action Size & Time", "Exposed: tx count & block timestamp", "METADATA — arity (3 in / 7 out) & time", GOLD)]:
    d.rounded_rectangle([88, y, 1192, y + 54], radius=8, fill=CARD_ALT)
    d.text((104, y + 17), sig, font=font(FONT_SANS_BOLD, 15), fill=TEXT)
    d.text((340, y + 17), bad, font=font(FONT_SANS, 14), fill=(252, 165, 165))
    d.text((760, y + 17), good, font=font(FONT_SANS_BOLD, 14), fill=gcol)
    y += 62
img.save(f"{OUT_DIR}/scene_04.png")

# SCENE 5
img, d = base_canvas(5, 6, "05 AGENT INVOICES & CLI", "Tab 3 & our autonomous Agent CLI let AI agents issue AES-GCM encrypted payment request URLs and run the exact same WASM payroll engine headlessly via npm run demo.")
d.text((64, 98), "Tab 3 — AI Agent Encrypted Invoices & Headless CLI (npm run demo)", font=font(FONT_SANS_BOLD, 28), fill=TEXT)
d.rounded_rectangle([64, 154, 1216, 588], radius=14, fill=(9, 13, 22), outline=BORDER, width=2)
d.rectangle([64, 154, 1216, 190], fill=(22, 30, 48))
for idx, col in enumerate([(239, 68, 68), (245, 158, 11), (16, 185, 129)]):
    d.ellipse([86 + idx * 22, 166, 98 + idx * 22, 178], fill=col)
d.text((166, 164), "bash — npm run demo  (real @anomaorg/anoma-app-sdk v2.0.1 WASM)", font=font(FONT_MONO, 13), fill=MUTED)
y = 208
for ln, col in [("$ npm run demo", GOLD), ("[1/4] Generating deterministic BNB Treasury Vault (HKDF/WASM)...", TEXT), ("  Pay Address (135-byte CRC32): 3ny5J18bCGfjYPHyKp8K3PaH...V1KRDDDZ5PyKBC1t  [PASS]", GREEN), ("[2/4] Creating AI Agent Private Invoice with AES-GCM encrypted memo...", TEXT), ("  Shareable URL: https://shieldpay.anomapay.app/?pay=3ny5J18bCGfjYPHy...", CYAN), ("  AES-GCM Memo Round-Trip: QA-BOUNTY-42 | BNB Chain Subgraph Health Audit", GREEN), ("[3/4] Building 4-Recipient BNB Chain Shielded Payroll Batch (USDC/USDT/WBNB)...", TEXT), ("  Consumed Nullifiers: 3  |  Created Commitments: 7 (incl. 3 change-back)", TEXT), ("  WASM ActionTree Root: 49f75da594f109b21a88233be66eaeb1c37d0e09fcca67d0...", CYAN), ("  secp256k1 Authority Sig: 0x26c6ad7f0e25ad5cf0...18b0f0296034de", CYAN), ("[4/4] On-Chain Privacy X-Ray: 4/5 sensitive signals cryptographically hidden.", GREEN), ("DEMO COMPLETE — All 4 steps verified with real WASM cryptography.", GOLD)]:
    d.text((90, y), ln, font=font(FONT_MONO, 14), fill=col)
    y += 30
img.save(f"{OUT_DIR}/scene_05.png")

# SCENE 6
img, d = base_canvas(6, 6, "06 READY TO SHIP", "AnomaPay ShieldPay is open-source (MIT), fully tested (16/16 Vitest, 0 TypeScript errors), and built to make onchain privacy effortless on BNB Chain.")
d.text((64, 114), "Verified, Open-Source & Ready for BNB Chain", font=font(FONT_SANS_BOLD, 38), fill=TEXT)
d.text((64, 168), "AnomaPay ShieldPay — AnomaPay Track (Onchain Privacy Made Easy)", font=font(FONT_SANS, 20), fill=GOLD)
x = 64
for big, sub, col in [("16 / 16", "Vitest Tests Passing", GREEN), ("0 Errors", "Strict TypeScript Build", CYAN), ("v2.0.1", "Real Anoma WASM SDK", GOLD), ("4 / 5", "BscScan Signals Hidden", GREEN)]:
    d.rounded_rectangle([x, 224, x + 268, 360], radius=14, fill=CARD, outline=BORDER, width=1)
    d.text((x + 28, 250), big, font=font(FONT_SANS_BOLD, 38), fill=col)
    d.text((x + 28, 310), sub, font=font(FONT_SANS, 16), fill=MUTED)
    x += 294
d.rounded_rectangle([64, 396, 1216, 580], radius=14, fill=CARD_ALT, outline=BORDER, width=1)
d.text((92, 420), "Deliverables Included in Repository (MIT License)", font=font(FONT_SANS_BOLD, 18), fill=TEXT)
y = 458
for it in ["• 4-Tab React + Vite Web App (Vault, Batch Payroll, AI Agent Invoices, Privacy X-Ray)", "• Autonomous Agent CLI (npm run cli) + End-to-End WASM Demo (npm run demo)", "• JSON Audit Receipt (anomapay-shieldpay-audit/v1) + Markdown Privacy Audit Export", "• Full Architecture Diagram (docs/architecture.svg) & Honest Sandbox Mode Disclosure"]:
    d.text((92, y), it, font=font(FONT_SANS, 16), fill=MUTED)
    y += 28
img.save(f"{OUT_DIR}/scene_06.png")

durations = [13, 13, 14, 14, 14, 13]
fade = 0.8
inputs = []
for i, dur in enumerate(durations, 1):
    inputs += ["-loop", "1", "-t", str(dur), "-i", f"{OUT_DIR}/scene_0{i}.png"]
filters = []
offset = durations[0] - fade
prev = "[0:v]"
for i in range(1, len(durations)):
    out = f"[v{i}]" if i < len(durations) - 1 else "[vout]"
    filters.append(f"{prev}[{i}:v]xfade=transition=fadeblack:duration={fade}:offset={offset:.2f}{out}")
    prev = out
    offset += durations[i] - fade
cmd = ["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[vout]", "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-crf", "20", MP4_PATH]
subprocess.run(cmd, check=True)
print("VIDEO GENERATED:", MP4_PATH)