const http = require('http');
const fs = require('fs');
const path = require('path');
const { processUrl } = require('./website_processor');
const { runScraper } = require('./scraper_engine');

const PORT = 3000;

const server = http.createServer(async (req, res) => {
    // Serve the HTML file
    if (req.method === 'GET' && req.url === '/') {
        const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
        return;
    }

    // Handle scrape requests
    if (req.method === 'POST' && req.url === '/scrape') {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', async () => {
            try {
                const { query } = JSON.parse(body);
                console.log(`Starting scrape for: ${query}`);

                // Run the scraper
                const results = await runScraper(query);

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: true,
                    count: results.length,
                    message: 'Scraping completed successfully'
                }));
            } catch (error) {
                console.error('Scraping error:', error);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: error.message
                }));
            }
        });
        return;
    }

    // Handle URL scrape requests
    if (req.method === 'POST' && req.url === '/scrape-url') {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', async () => {
            try {
                const { url } = JSON.parse(body);
                console.log(`Starting URL scrape for: ${url}`);

                // 1. Process URL to get Query
                const { query } = await processUrl(url);
                console.log(`Derived query from URL: ${query}`);

                // 2. Run the scraper with the derived query
                const results = await runScraper(query);

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: true,
                    count: results.length,
                    derivedQuery: query,
                    message: 'Scraping completed successfully'
                }));
            } catch (error) {
                console.error('URL scraping error:', error);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: error.message
                }));
            }
        });
        return;
    }

    // 404 for other routes
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
});

server.listen(PORT, () => {
    console.log(`\n🚀 Server running at http://localhost:${PORT}`);
    console.log(`📊 Open your browser and navigate to the URL above\n`);
});
