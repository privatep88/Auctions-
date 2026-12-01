import fs from 'fs';
import path from 'path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');

function resolveExpectedBasePath() {
  const explicit = process.env.VITE_BASE_PATH?.trim();
  if (explicit) {
    const withLeading = explicit.startsWith('/') ? explicit : `/${explicit}`;
    return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
  }
  if (process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_REPOSITORY) {
    const repo = process.env.GITHUB_REPOSITORY.split('/')[1];
    if (repo && !repo.endsWith('.github.io')) {
      return `/${repo}/`;
    }
  }
  return '/';
}

const errors = [];
const info = [];

function fail(msg) {
  errors.push(msg);
}

function assertFileNonEmpty(absPath, label) {
  if (!fs.existsSync(absPath)) {
    fail(`Missing required production file (${label}): ${path.relative(rootDir, absPath)}`);
    return false;
  }
  const st = fs.statSync(absPath);
  if (!st.isFile() || st.size === 0) {
    fail(`Empty or non-file production asset (${label}): ${path.relative(rootDir, absPath)}`);
    return false;
  }
  return true;
}

function stripBasePrefix(refUrl, expectedBase) {
  if (expectedBase !== '/' && refUrl.startsWith(expectedBase)) {
    return refUrl.slice(expectedBase.length);
  }
  if (refUrl.startsWith('/')) {
    return refUrl.slice(1);
  }
  return refUrl.replace(/^\.\//, '');
}

// 1. Verify dist/ and index.html
if (!fs.existsSync(distDir)) {
  fail('dist/ directory does not exist. Run "npm run build" first.');
}
const indexHtmlPath = path.join(distDir, 'index.html');
let indexHtml = '';
if (assertFileNonEmpty(indexHtmlPath, 'HTML entrypoint')) {
  indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
}

// 2. Verify .nojekyll for GitHub Pages
const nojekyllPath = path.join(distDir, '.nojekyll');
if (!fs.existsSync(nojekyllPath)) {
  fail('Missing dist/.nojekyll file required for GitHub Pages static hosting.');
}

// 3. Verify Vite manifest & all bundled JS/CSS/asset outputs
const manifestPath = path.join(distDir, '.vite', 'manifest.json');
let manifest = {};
if (assertFileNonEmpty(manifestPath, 'Vite build manifest')) {
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    fail(`Failed to parse dist/.vite/manifest.json: ${err.message}`);
  }
}

const manifestFiles = new Set();
let jsCount = 0;
let cssCount = 0;

for (const [key, entry] of Object.entries(manifest)) {
  if (entry.file) {
    manifestFiles.add(entry.file);
    assertFileNonEmpty(path.join(distDir, entry.file), `manifest entry ${key}`);
    if (entry.file.endsWith('.js')) jsCount++;
    if (entry.file.endsWith('.css')) cssCount++;
  }
  for (const cssFile of entry.css || []) {
    manifestFiles.add(cssFile);
    assertFileNonEmpty(path.join(distDir, cssFile), `manifest CSS for ${key}`);
    cssCount++;
  }
  for (const assetFile of entry.assets || []) {
    manifestFiles.add(assetFile);
    assertFileNonEmpty(path.join(distDir, assetFile), `manifest asset for ${key}`);
  }
}

if (jsCount === 0) fail('No production JavaScript bundle found in Vite manifest.');
if (cssCount === 0) fail('No production CSS stylesheet found in Vite manifest.');

// 4. Verify dist/index.html references, Vite base path compliance, and no raw TS/TSX source calls
const expectedBase = resolveExpectedBasePath();
if (indexHtml) {
  if (/\/src\/main\.tsx/i.test(indexHtml) || /src=["'][^"']+\.(ts|tsx)["']/i.test(indexHtml)) {
    fail('Production dist/index.html references raw TypeScript source files (.ts/.tsx).');
  }

  const refMatches = [...indexHtml.matchAll(/(?:src|href)=["']([^"']+)["']/gi)];
  let hasModuleScript = false;
  let hasStylesheet = false;

  for (const match of refMatches) {
    const rawRef = match[1];
    if (!rawRef || /^(https?:|data:|mailto:|tel:|#)/i.test(rawRef)) continue;

    if (/\.js(\?|$)/i.test(rawRef)) hasModuleScript = true;
    if (/\.css(\?|$)/i.test(rawRef)) hasStylesheet = true;

    if (expectedBase !== '/' && rawRef.startsWith('/') && !rawRef.startsWith(expectedBase)) {
      fail(`Asset reference in dist/index.html does not match configured Vite base "${expectedBase}": ${rawRef}`);
    }

    const relDiskPath = stripBasePrefix(rawRef, expectedBase);
    assertFileNonEmpty(path.join(distDir, relDiskPath), `index.html reference "${rawRef}"`);
  }

  if (!hasModuleScript) fail('dist/index.html is missing a built JavaScript module <script>.');
  if (!hasStylesheet) fail('dist/index.html is missing a built CSS stylesheet <link>.');
}

// 5. Dynamically discover active logo, header/banner, footer, and vehicle assets referenced in source
const brandFile = fs.readFileSync(path.join(rootDir, 'src/shared/brand.ts'), 'utf8');
const brandLogoMatch = brandFile.match(/logoUrl:\s*['"]([^'"]+)['"]/);
const activeLogoRef = brandLogoMatch ? brandLogoMatch[1] : null;
if (!activeLogoRef) {
  fail('Could not determine active BRAND.logoUrl from src/shared/brand.ts.');
} else {
  const logoRelPath = activeLogoRef.replace(/^\/+/, '');
  if (assertFileNonEmpty(path.join(distDir, logoRelPath), 'active platform logo')) {
    info.push(`Verified active logo: ${logoRelPath}`);
  }
}

// Collect every local image path referenced in key UI & seed modules
const sourceFilesToScan = [
  'src/shared/brand.ts',
  'src/data/vehicleCatalog.ts',
  'src/components/SectionBanner.tsx',
  'src/components/AuthModal.tsx',
  'src/components/AdminPortalView.tsx',
  'src/components/Navbar.tsx',
  'src/components/Footer.tsx',
  'server/seed.ts',
];

const discoveredImageRefs = new Set();
for (const relSrc of sourceFilesToScan) {
  const fullSrc = path.join(rootDir, relSrc);
  if (!fs.existsSync(fullSrc)) continue;
  const content = fs.readFileSync(fullSrc, 'utf8');
  const matches = content.matchAll(/['"](\/(?:assets|src\/assets)\/[^'"]+\.(?:webp|png|jpg|jpeg|svg|gif))['"]/gi);
  for (const m of matches) {
    discoveredImageRefs.add(m[1]);
  }
}

// Also verify any manifest-emitted brand/header/footer images if Vite imported them directly
const manifestAssetsList = [...manifestFiles];
for (const mf of manifestAssetsList) {
  if (/\.(webp|png|jpg|jpeg|svg)$/i.test(mf)) {
    assertFileNonEmpty(path.join(distDir, mf), `bundled image ${mf}`);
  }
}

if (discoveredImageRefs.size === 0) {
  fail('No active image asset references were discovered across source files.');
} else {
  for (const imgRef of discoveredImageRefs) {
    const relPath = imgRef.replace(/^\/+/, '');
    assertFileNonEmpty(path.join(distDir, relPath), `referenced image ${imgRef}`);
  }
  info.push(`Verified ${discoveredImageRefs.size} referenced platform/banner/vehicle image assets in dist/`);
}

// 6. Verify built JS bundles reference active logo, canonical public catalog lots/auctions,
//    and contain no raw /src/main.tsx calls or private server credentials
const distAssetsDir = path.join(distDir, 'assets');
const requiredLots = [
  'SAA-2026-101',
  'SAA-2026-102',
  'SAA-2026-103',
  'SAA-2026-104',
  'SAA-2026-105',
  'SAA-2026-106',
  'SAA-2026-091',
  'SAA-2026-092',
  'SAA-2026-093',
];
const requiredAuctions = [
  'SAAED-AUC-2026-41',
  'SAAED-GOV-2026-12',
  'SAAED-AUC-2026-40',
];

if (fs.existsSync(distAssetsDir)) {
  const bundleFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
  let logoReferencedInBundle = false;
  const foundLots = new Set();
  const foundAuctions = new Set();
  const activeLogoBasename = activeLogoRef ? path.basename(activeLogoRef) : '';

  for (const bf of bundleFiles) {
    const content = fs.readFileSync(path.join(distAssetsDir, bf), 'utf8');
    if (activeLogoBasename && content.includes(activeLogoBasename)) {
      logoReferencedInBundle = true;
    }
    for (const lotNo of requiredLots) {
      if (content.includes(lotNo)) foundLots.add(lotNo);
    }
    for (const aucCode of requiredAuctions) {
      if (content.includes(aucCode)) foundAuctions.add(aucCode);
    }
    if (/passwordHash|scryptSync|process\.env\.SAAED_ADMIN_PASSCODE|DEP-UAE-88412|INV-SAA-2026-0091/.test(content)) {
      fail(`Built JS bundle ${bf} unexpectedly references server-only authentication or financial internals.`);
    }
    if (/import\(["']\/src\/main\.tsx["']\)/.test(content)) {
      fail(`Built JS bundle ${bf} contains direct reference to /src/main.tsx.`);
    }
  }

  if (activeLogoBasename && !logoReferencedInBundle) {
    fail(`Active logo "${activeLogoBasename}" is not referenced by any built JS bundle.`);
  }
  for (const lotNo of requiredLots) {
    if (!foundLots.has(lotNo)) {
      fail(`Missing canonical static catalog lot "${lotNo}" in built JS bundles.`);
    }
  }
  for (const aucCode of requiredAuctions) {
    if (!foundAuctions.has(aucCode)) {
      fail(`Missing canonical static catalog auction "${aucCode}" in built JS bundles.`);
    }
  }
  info.push(`Verified ${foundLots.size} canonical lots and ${foundAuctions.size} auctions bundled in dist/assets`);
}

if (errors.length > 0) {
  console.error('\nPOST-BUILD PRODUCTION VERIFICATION FAILED\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  console.error('');
  process.exit(1);
}

console.log('\nPOST-BUILD PRODUCTION VERIFICATION PASSED');
console.log(`  - Vite base path: ${expectedBase}`);
console.log(`  - JS chunks in manifest: ${jsCount}`);
console.log(`  - CSS files in manifest: ${cssCount}`);
for (const line of info) {
  console.log(`  - ${line}`);
}
console.log('  - .nojekyll present: yes');
console.log('  - No raw .ts/.tsx references in dist/index.html: yes\n');
