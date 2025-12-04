const { chromium } = require('playwright');

async function getFacebookLocation(page, url) {
    try {
        console.log(`Checking Facebook for location: ${url}`);
        await page.goto(url, { timeout: 30000, waitUntil: 'domcontentloaded' });

        // Check for "About" or "Intro" section text
        // Facebook structure changes often, so we look for common patterns
        const bodyText = await page.innerText('body');

        // Simple regex for City, State
        const stateAbbreviations = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
        const stateFullNames = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
        const stateRegex = new RegExp(`\\b([A-Z][a-zA-Z\\s]+),\\s*(${stateAbbreviations}|${stateFullNames})\\b`, 'i');

        const match = bodyText.match(stateRegex);
        if (match) {
            console.log(`Found location on Facebook: ${match[0]}`);
            return match[0];
        }
    } catch (e) {
        console.log(`Error checking Facebook: ${e.message}`);
    }
    return '';
}

async function getLinkedInDetails(page, url) {
    try {
        console.log(`Checking LinkedIn for details: ${url}`);
        // Google referral trick to avoid authwall sometimes
        await page.goto('https://www.google.com');
        await page.waitForTimeout(1000);
        await page.goto(url, { timeout: 30000, waitUntil: 'domcontentloaded' });

        // Dismiss login modal if present
        try {
            const closeBtn = await page.$('button.modal__dismiss');
            if (closeBtn) await closeBtn.click();
        } catch (e) { }

        const title = await page.title();
        const bodyText = await page.innerText('body');

        let location = '';
        let topic = '';

        // Look for "Headquarters"
        // Often appears as "Headquarters\nCity, State"
        const hqRegex = /Headquarters\s*\n\s*([A-Z][a-zA-Z\s]+,\s*[A-Z][a-zA-Z\s]+)/i;
        const match = bodyText.match(hqRegex);
        if (match) {
            console.log(`Found location on LinkedIn: ${match[1]}`);
            location = match[1];
        }

        // Fallback to searching for any City, State pattern
        if (!location) {
            const stateAbbreviations = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
            const stateFullNames = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
            const stateRegex = new RegExp(`\\b([A-Z][a-zA-Z\\s]+),\\s*(${stateAbbreviations}|${stateFullNames})\\b`, 'i');

            const locMatch = bodyText.match(stateRegex);
            if (locMatch) {
                console.log(`Found potential location on LinkedIn: ${locMatch[0]}`);
                location = locMatch[0];
            }
        }

        // Extract Topic from Title
        // Format: "Name - Headline | LinkedIn" or "Name - Title - Company | LinkedIn"
        // e.g. "Bonnie Tsang - Narrative Creative Director & Storyteller - Self-employed | LinkedIn"
        const titleParts = title.split(/[-|]/).map(p => p.trim());
        if (titleParts.length > 1) {
            // Usually the second part is the headline/title
            const potentialTopic = titleParts[1];
            // Filter out generic terms if needed, but usually this is good
            if (potentialTopic && !potentialTopic.includes('LinkedIn') && potentialTopic.length > 2) {
                topic = potentialTopic;
            }
        }

        return { location, topic };

    } catch (e) {
        console.log(`Error checking LinkedIn: ${e.message}`);
    }
    return { location: '', topic: '' };
}

async function getInstagramDetails(page, url) {
    try {
        console.log(`Checking Instagram for details: ${url}`);
        await page.goto(url, { timeout: 30000, waitUntil: 'domcontentloaded' });

        // Instagram often blocks without login, but sometimes we get title/meta
        const title = await page.title();
        const description = await page.getAttribute('meta[name="description"]', 'content').catch(() => '');

        console.log(`IG Title: ${title}`);
        console.log(`IG Desc: ${description}`);

        let category = '';

        // Keywords to look for in bio/description
        const keywords = ['Artist', 'Designer', 'Director', 'Storyteller', 'Photographer', 'Studio', 'Agency', 'Consultant', 'Coach', 'Strategist', 'Writer', 'Editor', 'Producer'];

        // Check description (Bio)
        // Try to extract the actual bio part first (usually in quotes after "on Instagram:")
        const bioMatch = description.match(/on Instagram: "([^"]+)"/i);
        const bioText = bioMatch ? bioMatch[1] : description;

        for (const kw of keywords) {
            if (new RegExp(`\\b${kw}\\b`, 'i').test(bioText)) {
                // Split by common separators to isolate the role
                const parts = bioText.split(/[,/|•\n+]/);
                const matchingPart = parts.find(p => p.toLowerCase().includes(kw.toLowerCase()));
                if (matchingPart) {
                    category = matchingPart.trim();
                    // Clean up "on Instagram" etc. if it leaked through
                    category = category.replace(/on Instagram.*$/, '').trim();
                    // Remove leading/trailing punctuation
                    category = category.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
                    break;
                }
            }
        }

        if (!category && (title.includes('Designer') || description.includes('Designer'))) category = 'Designer';

        // Look for location in bio
        const stateAbbreviations = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
        const stateFullNames = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
        const stateRegex = new RegExp(`\\b([A-Z][a-zA-Z\\s]+),\\s*(${stateAbbreviations}|${stateFullNames})\\b`, 'i');

        const locMatch = description.match(stateRegex);
        let location = locMatch ? locMatch[0] : '';

        return { category, location };

    } catch (e) {
        console.log(`Error checking Instagram: ${e.message}`);
    }
    return { category: '', location: '' };
}

async function searchGoogleForLinkedIn(browser, businessName, location) {
    // Clean business name if it looks like a domain
    let queryName = businessName;
    if (businessName.includes('.')) {
        queryName = businessName.split('.')[0];
        // Capitalize first letter
        queryName = queryName.charAt(0).toUpperCase() + queryName.slice(1);
    }

    console.log(`Fallback: Searching Google for LinkedIn profile for "${queryName}"...`);
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
        const query = `site:linkedin.com "${queryName}" ${location || ''}`;
        await page.goto(`https://www.google.com/search?q=${encodeURIComponent(query)}`);

        // Wait for results - look for any LinkedIn link
        try {
            await page.waitForSelector('a[href*="linkedin.com"]', { timeout: 10000 });
        } catch (e) {
            console.log('Google search selector timeout. Dumping content for debug...');
            const content = await page.content();
            console.log(content.substring(0, 500));
            throw e; // Re-throw to trigger DDG fallback
        }

        const linkEl = await page.$('a[href*="linkedin.com"]');
        if (linkEl) {
            const url = await linkEl.getAttribute('href');
            // Get the parent container to find title/snippet
            const container = await linkEl.evaluateHandle(el => el.closest('div.g') || el.closest('div[data-hveid]'));

            let title = '';
            let snippet = '';

            if (container) {
                const titleEl = await container.$('h3');
                const snippetEl = await container.$('div[style*="-webkit-line-clamp"]');
                title = titleEl ? await titleEl.innerText() : '';
                snippet = snippetEl ? await snippetEl.innerText() : '';
            }

            console.log(`Found LinkedIn result: ${title} - ${url}`);

            // Extract Topic from Title (e.g. "Name - Title - Company")
            let topic = '';
            const titleParts = title.split(/[-|]/).map(p => p.trim());
            if (titleParts.length > 1) {
                // Usually the second part is the headline/title if first is name
                // Or if it's "Company: Description", it might be the description
                const potentialTopic = titleParts[1];
                if (potentialTopic && !potentialTopic.includes('LinkedIn') && potentialTopic.length > 2) {
                    topic = potentialTopic;
                }
            }

            // Extract Location from Snippet if possible
            let foundLocation = '';
            const stateAbbreviations = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
            const stateFullNames = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
            const caAbbreviations = "AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT";
            const caFullNames = "Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland and Labrador|Nova Scotia|Northwest Territories|Nunavut|Ontario|Prince Edward Island|Quebec|Saskatchewan|Yukon";

            const stateRegex = new RegExp(`\\b([A-Z][a-zA-Z\\s]+),\\s*(${stateAbbreviations}|${stateFullNames}|${caAbbreviations}|${caFullNames})\\b`, 'i');

            const locMatch = snippet.match(stateRegex);
            if (locMatch) {
                foundLocation = locMatch[0];
            }

            return { topic, location: foundLocation, url };
        }

    } catch (e) {
        console.log(`Error searching Google for LinkedIn: ${e.message}`);

        // Try DuckDuckGo Fallback
        try {
            console.log('Trying DuckDuckGo fallback...');
            // Broader query: Name + LinkedIn
            const ddgQuery = `"${queryName}" LinkedIn ${location || ''}`;
            await page.goto(`https://duckduckgo.com/?q=${encodeURIComponent(ddgQuery)}&kl=us-en`);

            await page.waitForSelector('a[href*="linkedin.com"]', { timeout: 10000 });
            const ddgLinks = await page.$$('a[href*="linkedin.com"]');

            for (const link of ddgLinks) {
                const url = await link.getAttribute('href');
                if (url && (url.includes('/in/') || url.includes('/company/'))) {
                    const title = await link.innerText();
                    console.log(`Found LinkedIn result via DDG: ${title} - ${url}`);

                    // Extract Topic from Title
                    let topic = '';
                    const titleParts = title.split(/[-|]/).map(p => p.trim());
                    if (titleParts.length > 1) {
                        const potentialTopic = titleParts[1];
                        if (potentialTopic && !potentialTopic.includes('LinkedIn') && potentialTopic.length > 2) {
                            topic = potentialTopic;
                        }
                    }
                    return { topic, location: '', url };
                }
            }
        } catch (ddgError) {
            console.log(`DuckDuckGo fallback failed: ${ddgError.message}`);

            // Try Bing Fallback
            try {
                console.log('Trying Bing fallback...');
                const bingQuery = `site:linkedin.com "${queryName}" ${location || ''}`;
                await page.goto(`https://www.bing.com/search?q=${encodeURIComponent(bingQuery)}`);

                await page.waitForSelector('li.b_algo h2 a', { timeout: 10000 });
                const bingLink = await page.$('li.b_algo h2 a');

                if (bingLink) {
                    const url = await bingLink.getAttribute('href');
                    const title = await bingLink.innerText();
                    console.log(`Found LinkedIn result via Bing: ${title} - ${url}`);

                    // Extract Topic from Title
                    let topic = '';
                    const titleParts = title.split(/[-|]/).map(p => p.trim());
                    if (titleParts.length > 1) {
                        const potentialTopic = titleParts[1];
                        if (potentialTopic && !potentialTopic.includes('LinkedIn') && potentialTopic.length > 2) {
                            topic = potentialTopic;
                        }
                    }

                    // Extract Location from Snippet
                    let foundLocation = '';
                    const snippetEl = await page.$('li.b_algo p');
                    if (snippetEl) {
                        const snippet = await snippetEl.innerText();
                        const stateAbbreviations = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
                        const stateFullNames = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
                        const caAbbreviations = "AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT";
                        const caFullNames = "Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland and Labrador|Nova Scotia|Northwest Territories|Nunavut|Ontario|Prince Edward Island|Quebec|Saskatchewan|Yukon";

                        const stateRegex = new RegExp(`\\b([A-Z][a-zA-Z\\s]+),\\s*(${stateAbbreviations}|${stateFullNames}|${caAbbreviations}|${caFullNames})\\b`, 'i');
                        const locMatch = snippet.match(stateRegex);
                        if (locMatch) foundLocation = locMatch[0];
                    }

                    return { topic, location: foundLocation, url };
                }
            } catch (bingError) {
                console.log(`Bing fallback failed: ${bingError.message}`);
            }
        }
    } finally {
        await page.close();
        await context.close();
    }
    return { topic: '', location: '', url: '' };
}

async function processUrl(inputUrl) {
    console.log(`Processing URL: ${inputUrl}`);

    // 1. Normalize URL
    let url = inputUrl.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }

    console.log(`Visiting: ${url}`);

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    });
    const page = await context.newPage();

    let businessName = '';
    let location = '';
    let category = '';
    let topic = '';
    let facebookUrl = '';
    let linkedinUrl = '';
    let instagramUrl = '';

    try {
        await page.goto(url, { timeout: 30000, waitUntil: 'domcontentloaded' });

        // 2. Extract Business Name / Category / Description
        const title = await page.title();
        const h1 = await page.textContent('h1').catch(() => '');
        const domain = new URL(url).hostname.replace('www.', '');

        // Name Logic: H1 is often a slogan. If too long, use Title or Domain.
        // Also check for generic H1s
        const genericH1s = ['client challenge', 'welcome', 'home', 'about us', 'contact', 'portfolio', 'services'];
        console.log(`Extracted H1: "${h1}"`);
        console.log(`Page Title: "${title}"`);

        if (h1 && h1.length < 50 && !genericH1s.some(g => h1.toLowerCase().includes(g))) {
            businessName = h1;
        } else {
            console.log('H1 rejected (too long or generic). Using Title/Domain.');
            // Try to extract name from title (often "Name - Page" or "Name | Category")
            const titleParts = title.split(/[-|]/);
            if (titleParts.length > 0) {
                let potentialName = titleParts[0].trim();

                // If first part is long (> 30 chars) and there's a second part, try the second part
                if (potentialName.length > 30 && titleParts.length > 1) {
                    const secondPart = titleParts[1].trim();
                    if (secondPart.length < 30) {
                        potentialName = secondPart;
                        console.log(`First title part too long, using second part: ${potentialName}`);
                    }
                }

                // Check if title is also generic
                if (!genericH1s.some(g => potentialName.toLowerCase().includes(g))) {
                    businessName = potentialName;
                }
            }

            if (!businessName || businessName.length > 50) {
                console.log('Title rejected or too long. Using Domain.');
                businessName = domain;
            }
        }

        // Clean up business name (remove newlines, extra spaces)
        businessName = businessName.replace(/\s+/g, ' ').trim();

        const bodyText = await page.innerText('body');

        // 3. Extract Location (City, State/Province)
        const stateAbbreviations = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
        const stateFullNames = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
        // Canadian Provinces
        const caAbbreviations = "AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT";
        const caFullNames = "Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland and Labrador|Nova Scotia|Northwest Territories|Nunavut|Ontario|Prince Edward Island|Quebec|Saskatchewan|Yukon";

        const stateRegex = new RegExp(`\\b([A-Z][a-zA-Z\\s]+),\\s*(${stateAbbreviations}|${stateFullNames}|${caAbbreviations}|${caFullNames})\\b`, 'i');

        // Check Title first (high confidence)
        let locationMatch = title.match(stateRegex);
        if (locationMatch) {
            location = locationMatch[0];
        } else {
            // Check for "Based in", "Located in", "Live and create in" patterns
            // Updated regex to allow periods, apostrophes, ampersands, hyphens in city/region names
            // e.g. "St. John's", "Newfoundland & Labrador"
            const basedInRegex = /(?:Based|Located|Live and create) in\s+([A-Z][a-zA-Z\s.'&-]+?)(?:,|$|!|\n)/i;
            const basedInMatch = bodyText.match(basedInRegex);
            if (basedInMatch) {
                // Check if we can find the state/province after the city
                const city = basedInMatch[1].trim();
                // Look ahead in text for state
                const afterCityRegex = new RegExp(`${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},?\\s*(${stateAbbreviations}|${stateFullNames}|${caAbbreviations}|${caFullNames})`, 'i');
                const afterCityMatch = bodyText.match(afterCityRegex);

                if (afterCityMatch) {
                    location = afterCityMatch[0];
                } else {
                    location = city; // Just use city if no state found immediately
                }
                console.log(`Found location via 'Based/Located/Live in': ${location}`);
            }
        }

        // Extract Social Links
        // Scroll down a bit to trigger lazy loading
        await page.evaluate(() => window.scrollBy(0, 1000));
        await page.waitForTimeout(2000);

        const links = await page.$$('a[href]');
        console.log(`Found ${links.length} links on the page.`);

        for (const link of links) {
            const href = await link.getAttribute('href');
            if (href) {
                if (href.includes('facebook.com') && !href.includes('/sharer')) facebookUrl = href;
                if (href.includes('linkedin.com/company') || href.includes('linkedin.com/in/')) linkedinUrl = href;
                if (href.includes('instagram.com')) instagramUrl = href;
            }
        }

        // 4. Social Media Fallback for Location & Topic
        if ((!location || !topic) && facebookUrl) {
            const fbLoc = await getFacebookLocation(page, facebookUrl);
            if (!location && fbLoc) location = fbLoc;
        }
        if ((!location || !topic) && linkedinUrl) {
            const liDetails = await getLinkedInDetails(page, linkedinUrl);
            if (!location && liDetails.location) location = liDetails.location;
            if (!topic && liDetails.topic) topic = liDetails.topic;
        }
        if ((!location || !topic) && instagramUrl) {
            const igDetails = await getInstagramDetails(page, instagramUrl);
            if (!location && igDetails.location) location = igDetails.location;
            if (!topic && igDetails.category) topic = igDetails.category;
        }

        // 5. Fallback Strategy
        // Level 2: Check Secondary Pages (About, Contact, Terms)
        if (!location || !topic) {
            console.log('Level 2 Fallback: Checking secondary pages...');
            const secondaryKeywords = ['about', 'contact', 'terms', 'privacy'];
            const visitedUrls = new Set();

            // Extract hrefs first to avoid execution context issues during navigation
            const linkUrls = [];
            for (const link of links) {
                try {
                    const href = await link.getAttribute('href');
                    if (href) linkUrls.push(href);
                } catch (e) { }
            }

            for (const href of linkUrls) {
                // Check if link matches keywords and hasn't been visited
                if (secondaryKeywords.some(kw => href.toLowerCase().includes(kw)) && !visitedUrls.has(href)) {
                    // Ensure it's an internal link or absolute link to same domain
                    if (href.startsWith('/') || href.includes(domain)) {
                        let targetUrl = href;
                        if (href.startsWith('/')) {
                            targetUrl = new URL(href, url).toString();
                        }

                        if (visitedUrls.has(targetUrl)) continue;
                        visitedUrls.add(targetUrl);

                        console.log(`Visiting secondary page: ${targetUrl}`);
                        try {
                            await page.goto(targetUrl, { timeout: 15000, waitUntil: 'domcontentloaded' });
                            const subBodyText = await page.innerText('body');

                            // Try to find location
                            if (!location) {
                                const subLocMatch = subBodyText.match(stateRegex);
                                if (subLocMatch) {
                                    location = subLocMatch[0];
                                    console.log(`Found location on secondary page: ${location}`);
                                } else {
                                    // Try "Based in" regex on secondary page
                                    const subBasedInMatch = subBodyText.match(basedInRegex);
                                    if (subBasedInMatch) {
                                        const city = subBasedInMatch[1].trim();
                                        const afterCityRegex = new RegExp(`${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},?\\s*(${stateAbbreviations}|${stateFullNames}|${caAbbreviations}|${caFullNames})`, 'i');
                                        const afterCityMatch = subBodyText.match(afterCityRegex);
                                        if (afterCityMatch) {
                                            location = afterCityMatch[0];
                                        } else {
                                            location = city;
                                        }
                                        console.log(`Found location via 'Based in' on secondary page: ${location}`);
                                    }
                                }
                            }

                            // Try to find topic ("is a...")
                            if (!topic) {
                                const subIsAMatch = subBodyText.match(isAPattern);
                                if (subIsAMatch) {
                                    topic = subIsAMatch[1] + ' ' + subIsAMatch[2];
                                    console.log(`Found topic on secondary page: ${topic}`);
                                }
                            }

                            if (location && topic) break; // Found both, stop looking

                        } catch (e) {
                            console.log(`Error visiting ${targetUrl}: ${e.message}`);
                        }
                    }
                }
            }
        }

        // Level 3: Google Search for LinkedIn
        if (!location || !topic) {
            console.log('Level 3 Fallback: Google Search for LinkedIn...');
            // Need a new browser instance or context for this if we want to be safe, 
            // but we can reuse the current browser since we are done with the main site.
            const liResult = await searchGoogleForLinkedIn(browser, businessName, location);

            if (!location && liResult.location) {
                location = liResult.location;
                console.log(`Found location via Google/LinkedIn: ${location}`);
            }
            if (!topic && liResult.topic) {
                topic = liResult.topic;
                console.log(`Found topic via Google/LinkedIn: ${topic}`);
            }
        }

        // 6. Construct Query & Topic Extraction
        // Topic Strategy:
        // 1. Look for keywords in Title (separated by | or -)
        // 2. Look for "is a [Category]" in body
        // 3. Use Social Media Topic

        if (!topic) {
            // Extract potential topics from title
            const titleParts = title.split(/[-|]/).map(p => p.trim());
            const serviceKeywords = ['Design', 'Branding', 'Strategy', 'Marketing', 'Creative', 'Studio', 'Agency', 'Consulting', 'Photography', 'Production', 'Development', 'Web', 'Artist', 'Director', 'Storyteller'];

            for (const part of titleParts) {
                // If part contains a service keyword and is NOT the business name and NOT the location
                if (serviceKeywords.some(kw => part.includes(kw)) && !part.includes(businessName) && (!location || !part.includes(location))) {
                    topic = part;
                    break;
                }
            }
        }

        if (!topic && category) {
            topic = category;
        }

        if (!topic) {
            // Fallback to "is a..." pattern
            const isAPattern = /is an? ([\w\s]+) (company|agency|firm|studio|shop|store|provider|business)/i;
            const bodyMatch = bodyText.match(isAPattern);
            if (bodyMatch) {
                topic = bodyMatch[1] + ' ' + bodyMatch[2];
            }
        }

        let query = '';
        // STRICT RULE: Must have Topic AND Location
        if (location && topic) {
            query = `${topic} in ${location}`;
        } else {
            // If missing one, we can't form a valid "Lead Search" query as per user request.
            // We return empty query or a placeholder to indicate failure to find strict criteria.
            // However, to keep the return signature valid, we'll return what we have, 
            // and let the caller decide to skip.
            if (location) {
                query = `${businessName} in ${location}`; // Fallback if only location
            } else {
                query = businessName;
            }
            console.log("Warning: Missing Topic or Location. Query might be suboptimal.");
        }


        console.log(`Extracted Info - Name: ${businessName}, Location: ${location}, Topic: ${topic}`);
        console.log(`Generated Query: ${query}`);

        return {
            query: query,
            businessName: businessName,
            location: location,
            category: topic // Mapping topic to category for consistency
        };

    } catch (error) {
        console.error('Error processing website:', error);
        throw error;
    } finally {
        await browser.close();
    }
}

module.exports = { processUrl };
