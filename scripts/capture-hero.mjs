// Records the agamsharma.com intro fly-through into assets/hero.webp (WebP beats GIF here: 2.7 MB at 1280px vs 15 MB).
// Usage: npm run hero -- [startFraction] [endFraction] [frames]
// Steps the scroll one frame at a time (software WebGL is too slow for real-time video).
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';

const [start = 0, end = 0.12, frames = 96] = process.argv.slice(2).map(Number);
const FPS = 12, W = 1280, H = 400, TOP = 160; // crop band below the site's top buttons
const dir = '.hero-frames';
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir);

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: 720 } });
await page.goto('https://agamsharma.com', { waitUntil: 'networkidle', timeout: 90_000 });
await page.waitForTimeout(6000);
// Hide fixed overlay buttons so only the scene shows.
await page.addStyleTag({ content: 'button, a[role=button], [class*="toast"] { opacity: 0 !important; }' });

for (let i = 0; i < frames; i++) {
  const t = i / (frames - 1);
  const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // ease-in-out so the loop seam is calm
  await page.evaluate((f) => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), start + (end - start) * ease);
  await page.waitForTimeout(350); // let the site's scroll damping settle
  await page.screenshot({ path: `${dir}/f${String(i).padStart(4, '0')}.png`, clip: { x: 0, y: TOP, width: W, height: H } });
}
await browser.close();

// Play forward then backward so the loop has no jump cut.
const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const input = ['-framerate', String(FPS), '-i', `${dir}/f%04d.png`];
const pingpong = '[0]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1';
ff([...input, '-filter_complex', pingpong, '-c:v', 'libwebp_anim', '-quality', '70', '-compression_level', '6', '-loop', '0', 'assets/hero.webp']);

console.log('assets/hero.webp', (statSync('assets/hero.webp').size / 1e6).toFixed(2), 'MB');
