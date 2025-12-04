const { processUrl } = require('./website_processor');

(async () => {
    try {
        const url = 'https://www.stanford.edu';
        console.log(`Testing with URL: ${url}`);

        const result = await processUrl(url);

        console.log('Test Result:', JSON.stringify(result, null, 2));

    } catch (error) {
        console.error('Test Failed:', error);
    }
})();
