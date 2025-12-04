const fs = require('fs');
const csv = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const { processUrl } = require('./website_processor');
const { runScraper } = require('./scraper_engine');

const INPUT_FILE = 'cleaned_clients.csv';
const OUTPUT_DIR = 'scrapes';
const TARGET_ACCOUNT_ID = '1';

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR);
}

async function processAccount1() {
    const clients = [];

    // 1. Read and Parse CSV
    console.log(`Reading ${INPUT_FILE}...`);
    await new Promise((resolve, reject) => {
        fs.createReadStream(INPUT_FILE)
            .pipe(csv())
            .on('data', (data) => clients.push(data))
            .on('end', resolve)
            .on('error', reject);
    });

    console.log(`Loaded ${clients.length} clients.`);

    // 2. Filter for Account 1
    const accountClients = clients.filter(c => c.account_id === TARGET_ACCOUNT_ID);
    console.log(`Found ${accountClients.length} clients for Account ID ${TARGET_ACCOUNT_ID}.`);

    if (accountClients.length === 0) {
        console.log('No clients found for this account.');
        return;
    }

    const uniqueWebsites = new Set();
    const websitesToScrape = [];

    // Filter valid websites
    for (const client of accountClients) {
        let url = client.website;
        if (url && url.trim() !== '') {
            // Normalize URL
            if (!url.startsWith('http')) {
                url = `https://${url}`;
            }

            if (!uniqueWebsites.has(url)) {
                uniqueWebsites.add(url);
                websitesToScrape.push(url);
            }
        }
    }

    console.log(`Found ${websitesToScrape.length} unique websites to scrape.`);

    if (websitesToScrape.length === 0) {
        console.log('No websites to scrape for this account.');
        return;
    }

    const accountResults = [];

    // Scrape each website
    for (const url of websitesToScrape) {
        console.log(`--------------------------------------------------`);
        console.log(`Processing: ${url}`);

        try {
            // Get Query
            // Get Query
            const { query, category, location, businessName } = await processUrl(url);
            console.log(`Derived query: ${query}`);

            // STRICT CHECK: Must have both Location and Topic (Category)
            if (!location || !category || location === 'N/A' || category === 'N/A') {
                console.log('Missing Topic or Location. Skipping Google Maps search and recording available info.');
                accountResults.push({
                    account_id: TARGET_ACCOUNT_ID,
                    referrer: url,
                    search_topic: category || 'N/A',
                    search_location: location || 'N/A',
                    name: businessName || 'Unknown',
                    address: 'N/A',
                    phone: 'N/A',
                    website: url,
                    rating: 'N/A',
                    reviewCount: 'N/A',
                    reviewCategories: 'N/A',
                    mentionedNames: 'N/A',
                    email: 'N/A',
                    linkedin: 'N/A',
                    facebook: 'N/A',
                    instagram: 'N/A',
                    twitter: 'N/A',
                    url: 'N/A'
                });
                continue;
            }

            const { getNearbyCities } = require('./city_utils');

            // ... (existing imports)

            // ... (inside processAccount1 loop)

            // Run Scraper (don't write to CSV yet)
            // Add 2 minute timeout
            const scraperPromise = runScraper(query, null, null, false);
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Scraping timed out')), 120000)
            );

            let results = await Promise.race([scraperPromise, timeoutPromise]);
            console.log(`Initial search found ${results.length} results.`);

            // SPIRAL SEARCH LOGIC
            if (results.length < 12 && location && location !== 'N/A' && category && category !== 'N/A') {
                console.log(`Found less than 12 results. Initiating spiral search...`);

                // Parse city and state from location
                // Assumes "City, State" format
                const parts = location.split(',');
                if (parts.length >= 2) {
                    const city = parts[0].trim();
                    const state = parts[1].trim();

                    const nearbyCities = await getNearbyCities(city, state);

                    for (const nearbyCity of nearbyCities) {
                        if (results.length >= 12) break;

                        const spiralQuery = `${category} in ${nearbyCity}, ${state}`;
                        console.log(`Spiral search: ${spiralQuery}`);

                        try {
                            const spiralResults = await runScraper(spiralQuery, null, null, false);
                            console.log(`Found ${spiralResults.length} results in ${nearbyCity}.`);

                            // Deduplicate based on URL or Name
                            for (const res of spiralResults) {
                                if (!results.some(r => r.url === res.url || r.name === res.name)) {
                                    results.push(res);
                                }
                            }
                        } catch (e) {
                            console.log(`Error spiraling to ${nearbyCity}: ${e.message}`);
                        }
                    }
                }
            }

            // Add Referrer and Account ID
            for (const result of results) {
                result.referrer = url;
                result.account_id = TARGET_ACCOUNT_ID;
                result.search_topic = category || 'N/A';
                result.search_location = location || 'N/A';
                accountResults.push(result);
            }

        } catch (error) {
            console.error(`Error processing ${url}:`, error.message);
        }
    }

    // 4. Write Account CSV
    if (accountResults.length > 0) {
        const outputFilename = `${OUTPUT_DIR}/${TARGET_ACCOUNT_ID}_audience.csv`;
        console.log(`Writing ${accountResults.length} results to ${outputFilename}...`);

        const csvWriter = createCsvWriter({
            path: outputFilename,
            header: [
                { id: 'account_id', title: 'Account ID' },
                { id: 'referrer', title: 'Referrer URL' },
                { id: 'search_topic', title: 'Search Topic' },
                { id: 'search_location', title: 'Search Location' },
                { id: 'name', title: 'Name' },
                { id: 'address', title: 'Address' },
                { id: 'phone', title: 'Phone' },
                { id: 'website', title: 'Website' },
                { id: 'rating', title: 'Rating' },
                { id: 'reviewCount', title: 'Review Count' },
                { id: 'reviewCategories', title: 'Mentioned in # of Reviews' },
                { id: 'mentionedNames', title: 'Mentioned Names' },
                { id: 'email', title: 'Email' },
                { id: 'linkedin', title: 'LinkedIn URL' },
                { id: 'facebook', title: 'Facebook URL' },
                { id: 'instagram', title: 'Instagram URL' },
                { id: 'twitter', title: 'Twitter URL' },
                { id: 'url', title: 'URL' }
            ]
        });

        await csvWriter.writeRecords(accountResults);
        console.log(`Saved ${outputFilename}`);
    } else {
        console.log('No results found to write.');
    }

    console.log(`\n==================================================`);
    console.log('Account 1 processing complete!');
}

processAccount1();
