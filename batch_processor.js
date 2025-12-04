const { processUrl } = require('./website_processor');
const { runScraper } = require('./scraper_engine');

const urls = [
    'lulusatelier.com',
    'afroflavorsfoods.com',
    'musicbed.com',
    'riserehabpt.com',
    'axiomcorp.com'
];

(async () => {
    console.log(`Starting batch processing for ${urls.length} URLs...`);

    for (const rawUrl of urls) {
        // Normalize URL (add https:// if missing)
        let url = rawUrl;
        if (!url.startsWith('http')) {
            url = `https://${url}`;
        }

        console.log(`\n--------------------------------------------------`);
        console.log(`Processing: ${url}`);

        try {
            // 1. Process URL to get Query
            const { query, businessName } = await processUrl(url);
            console.log(`Derived query: ${query}`);

            // 2. Generate Output Filename
            // Extract domain name for filename: lulusatelier.com -> lulusatelier
            let domain = new URL(url).hostname.replace('www.', '');
            domain = domain.split('.')[0];
            const outputFilename = `${domain}_audience.csv`;

            // 3. Run Scraper
            console.log(`Scraping results to ${outputFilename}...`);
            await runScraper(query, null, outputFilename);

        } catch (error) {
            console.error(`Error processing ${url}:`, error.message);
        }
    }

    console.log(`\n--------------------------------------------------`);
    console.log('Batch processing complete!');
})();
