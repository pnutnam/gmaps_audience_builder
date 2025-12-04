const { processUrl } = require('./website_processor');

async function debug() {
    try {
        const url = 'http://processfortythree.com';
        console.log(`Debugging ${url}...`);
        const result = await processUrl(url);
        console.log('Result:', JSON.stringify(result, null, 2));
    } catch (e) {
        console.error(e);
    }
}

debug();
