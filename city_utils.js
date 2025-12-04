const { chromium } = require('playwright');

async function getNearbyCities(city, state) {
    console.log(`Finding cities near ${city}, ${state}...`);
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    const nearbyCities = [];

    try {
        // Format for citiesnear.com: https://citiesnear.com/New-York/New-York
        // Need to handle spaces and formatting
        const formattedCity = city.replace(/\s+/g, '-');
        const formattedState = state.replace(/\s+/g, '-');

        // Try state/city format first
        let url = `https://citiesnear.com/${formattedState}/${formattedCity}`;

        // Handle Canadian provinces or other formats if needed
        // For now, assume standard US/Canada format works or site redirects

        await page.goto(url, { timeout: 30000, waitUntil: 'domcontentloaded' });

        // Extract cities from the list
        // Look for links to other cities in the table or list
        // This selector might need adjustment based on actual site structure
        // Usually they have a list of "Cities 30 miles of ..."

        // Generic strategy: look for links that look like city names
        const cityLinks = await page.$$('ol li a');

        for (const link of cityLinks) {
            const text = await link.textContent();
            if (text && text.trim().length > 0) {
                nearbyCities.push(text.trim());
            }
            if (nearbyCities.length >= 10) break;
        }

        if (nearbyCities.length === 0) {
            // Fallback: try to find any list of cities
            const links = await page.$$('a[href*="/"]');
            for (const link of links) {
                const text = await link.textContent();
                // Heuristic: City names usually don't have numbers or "About"
                if (text && /^[A-Z][a-z]+(\s[A-Z][a-z]+)*$/.test(text) && !text.includes('Home') && !text.includes('Privacy')) {
                    nearbyCities.push(text.trim());
                }
                if (nearbyCities.length >= 5) break;
            }
        }

    } catch (error) {
        console.error(`Error fetching nearby cities: ${error.message}`);
    } finally {
        await browser.close();
    }

    console.log(`Found ${nearbyCities.length} nearby cities: ${nearbyCities.join(', ')}`);
    return nearbyCities;
}

module.exports = { getNearbyCities };
