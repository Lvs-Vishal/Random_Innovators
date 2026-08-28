import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.error('PAGE ERROR:', err));
  
  console.log('Navigating...');
  await page.goto('http://localhost:3001/dashboard', { waitUntil: 'networkidle0', timeout: 15000 }).catch(e => console.log('Goto error:', e.message));
  
  console.log('Done.');
  await browser.close();
})();
