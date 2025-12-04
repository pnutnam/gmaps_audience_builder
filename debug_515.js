const { chromium } = require('playwright');

(async () => {
    const url = 'http://www.515productions.com/';
    const browser = await chromium.launch({ headless: false });
    const page = await browser.newPage();
    await page.goto(url);

    const title = await page.title();
    const h1 = await page.textContent('h1').catch(() => 'No H1');
    const metaDesc = await page.getAttribute('meta[name="description"]', 'content').catch(() => 'No Meta Desc');
    const bodyText = await page.innerText('body');

    console.log('Title:', title);
    console.log('H1:', h1);
    console.log('Meta Description:', metaDesc);
    console.log('Body Text Snippet:', bodyText.substring(0, 500));

    await browser.close();
})();
