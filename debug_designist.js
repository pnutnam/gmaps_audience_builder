const { processUrl } = require('./website_processor');

async function debug() {
    const url = 'http://thedesignist.studio';
    console.log(`Debugging ${url}...`);
    try {
        const result = await processUrl(url);
        console.log('Result:', JSON.stringify(result, null, 2));
    } catch (error) {
        console.error('Error:', error);
    }
}

debug();
