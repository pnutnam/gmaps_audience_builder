const fs = require('fs');
const csv = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const { processUrl } = require('./website_processor');
const { runScraper } = require('./scraper_engine');

const INPUT_FILE = 'cleaned_clients.csv';
const OUTPUT_DIR = 'scrapes';

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR);
}

async function processAccounts() {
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

    // 2. Group by Account ID
    const accounts = {};
    for (const client of clients) {
        const accountId = client.account_id;
        if (!accountId) continue;

        if (!accounts[accountId]) {
            accounts[accountId] = [];
        }
        accounts[accountId].push(client);
    }

    const accountIds = Object.keys(accounts);
    console.log(`Found ${accountIds.length} unique accounts.`);

    // 3. Process Each Account
    for (const accountId of accountIds) {
        console.log(`\n==================================================`);
        console.log(`Processing Account ID: ${accountId}`);

        const accountClients = accounts[accountId];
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
            console.log('No websites to scrape for this account. Skipping.');
            continue;
        }

        const accountResults = [];

        // Scrape each website
        for (const url of websitesToScrape) {
            console.log(`--------------------------------------------------`);
            console.log(`Processing: ${url}`);

            try {
                // Get Query
                const { query } = await processUrl(url);
                console.log(`Derived query: ${query}`);

                // Run Scraper (don't write to CSV yet)
                // Add 2 minute timeout
                const scraperPromise = runScraper(query, null, null, false);
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Scraping timed out')), 120000)
                );

                const results = await Promise.race([scraperPromise, timeoutPromise]);

                // Add Referrer and Account ID
                for (const result of results) {
                    result.referrer = url;
                    result.account_id = accountId;
                    accountResults.push(result);
                }

            } catch (error) {
                console.error(`Error processing ${url}:`, error.message);
            }
        }

        // 4. Write Account CSV
        if (accountResults.length > 0) {
            const outputFilename = `${OUTPUT_DIR}/${accountId}_audience.csv`;
            console.log(`Writing ${accountResults.length} results to ${outputFilename}...`);

            const csvWriter = createCsvWriter({
                path: outputFilename,
                header: [
                    { id: 'account_id', title: 'Account ID' },
                    { id: 'referrer', title: 'Referrer URL' },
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
        }
    }

    console.log(`\n==================================================`);
    console.log('Batch processing complete!');
}

processAccounts();
