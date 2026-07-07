# Chrome Web Store — listing copy (Unlisted beta)

Paste these into the Web Store developer dashboard when uploading `extension/`.

## Item name
Priceprism — Price Transparency

## Short description (max 132 chars)
See the price behind your price. Report what you see; Priceprism compares the crowd to surface likely personalized pricing.

## Category
Shopping

## Language
English (United States)

## Detailed description
Priceprism is a crowd-powered price-transparency tool. Retailers increasingly set
prices around who they think you are — your location, device, and history.
Priceprism lets you report the price you actually see, then compares reports across
the crowd to surface likely personalized / surveillance pricing.

How it works:
• Open a product page. Priceprism detects the price and pre-fills it.
• Nothing is sent until YOU click "Report Current Page." You're always in control.
• Your report is compared against what other shoppers saw for the same product.

Privacy first:
• No name, email, or account is collected. No cookies or login data are ever sent
  (all requests use credentials: 'omit').
• No precise location, no persistent user ID, no tracking.
• Product URLs are sanitized — tracking parameters are stripped before storage.
• Optional context (broad region, logged-in/loyalty status) is user-reported only,
  never inferred from your session.

Findings are published only in aggregate — never as data about individuals. This is
an independent transparency project. No affiliate links, no sponsored results.

Beta note: This is an early access build. Thanks for helping build the dataset.

## Privacy policy URL
https://priceprism.vercel.app/privacy

## Permission justifications (Web Store review asks for these)
- activeTab: read the price on the product page you're actively viewing (after you
  click the icon), only to pre-fill a report you choose to submit.
- storage: remember your pending report and settings between popup opens.
- Content scripts (amazon.com, target.com, walmart.com only): detect the displayed
  price on product pages so it can be pre-filled. Nothing is transmitted until you
  explicitly click submit; no cookies/credentials are read.
- host_permissions (priceprism-api.onrender.com): send your confirmed report to the
  Priceprism API.

## Data usage disclosure (Privacy practices tab)
- Data collected: **Website content** — the product URL + price you choose to report
  (URL is sanitized; tracking params stripped). Optional coarse region + login/loyalty
  checkboxes you fill in yourself.
- NOT collected: PII, name/email, authentication info, financial/health data, personal
  communications, location, or general web browsing history.
- Certify: not sold to third parties; used only for the single purpose (aggregate price
  transparency); not used for creditworthiness/lending.
- Privacy policy URL: https://priceprism.vercel.app/privacy

## Assets needed for the listing (create in dashboard)
- Store icon: 128×128 — use extension/icons/icon128.png
- Screenshots (1280×800 or 640×400), suggested:
  1. The popup on a product page (detected price + Report button)
  2. The transparency dashboard (https://priceprism.vercel.app/dashboard)
  3. A consumer alert card (price above/below crowd average)
- Small promo tile (440×280): the Priceprism logo on the indigo tile
