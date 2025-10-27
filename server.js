import express from 'express';
import puppeteer from 'puppeteer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Helper function to wait/delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Random delay to mimic human behavior
const randomDelay = (min, max) => {
    const ms = Math.floor(Math.random() * (max - min + 1)) + min;
    return delay(ms);
};

// Human-like typing with random delays
const humanType = async (page, text) => {
    for (const char of text) {
        await page.keyboard.type(char);
        await randomDelay(50, 150); // Random delay between keystrokes
    }
};

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Serve the HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Scraping endpoint
app.post('/api/scrape', async (req, res) => {
    const { url, username, password } = req.body;

    if (!url || !username || !password) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    let browser;
    
    try {
        // Launch browser with modern configuration
        browser = await puppeteer.launch({
            headless: false, // Set to false to see the browser
            devtools: false, // Set to true to open devtools automatically
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu',
                '--no-first-run',
                '--no-zygote',
                '--disable-blink-features=AutomationControlled'
            ],
            ignoreHTTPSErrors: true,
            slowMo: 50 // Slow down actions by 50ms so you can see what's happening
        });

        const page = await browser.newPage();
        
        // Set modern viewport
        await page.setViewport({ 
            width: 1920, 
            height: 1080,
            deviceScaleFactor: 1
        });

        // Set user agent to avoid detection
        await page.setUserAgent(
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
        );

        // Enhanced stealth mode - more comprehensive
        await page.evaluateOnNewDocument(() => {
            // Remove webdriver property
            Object.defineProperty(navigator, 'webdriver', {
                get: () => false,
            });
            
            // Mock plugins
            Object.defineProperty(navigator, 'plugins', {
                get: () => [1, 2, 3, 4, 5],
            });
            
            // Mock languages
            Object.defineProperty(navigator, 'languages', {
                get: () => ['en-US', 'en'],
            });
            
            // Chrome present
            window.chrome = {
                runtime: {}
            };
            
            // Permissions
            const originalQuery = window.navigator.permissions.query;
            window.navigator.permissions.query = (parameters) => (
                parameters.name === 'notifications' ?
                    Promise.resolve({ state: Notification.permission }) :
                    originalQuery(parameters)
            );
        });

        console.log(`Navigating to: ${url}`);

        // Navigate to the URL with modern options
        await page.goto(url, { 
            waitUntil: 'domcontentloaded',
            timeout: 30000 
        });

        // Random wait like a human reading the page
        await randomDelay(1500, 3000);

        // Check for CAPTCHA
        const hasCaptcha = await page.evaluate(() => {
            return document.querySelector('iframe[src*="recaptcha"]') !== null ||
                   document.querySelector('iframe[src*="hcaptcha"]') !== null ||
                   document.querySelector('.g-recaptcha') !== null ||
                   document.querySelector('.h-captcha') !== null ||
                   document.body.innerText.toLowerCase().includes('captcha');
        });

        if (hasCaptcha) {
            console.log('⚠️  CAPTCHA DETECTED! Please solve it manually in the browser.');
            console.log('⏳ Waiting 60 seconds for you to solve the CAPTCHA...');
            
            // Wait for user to solve CAPTCHA
            await delay(60000); // 60 seconds
            
            console.log('✓ Continuing after CAPTCHA wait...');
        }

        // Modern approach: Try to find username field
        const usernameSelectors = [
            'input[type="text"]:not([type="hidden"])',
            'input[type="email"]',
            'input[name*="user" i]',
            'input[name*="email" i]',
            'input[id*="user" i]',
            'input[id*="email" i]',
            'input[placeholder*="user" i]',
            'input[placeholder*="email" i]',
            'input[autocomplete="username"]',
            'input[autocomplete="email"]'
        ];

        let usernameInput = null;
        for (const selector of usernameSelectors) {
            try {
                usernameInput = await page.$(selector);
                if (usernameInput) {
                    const isVisible = await page.evaluate(el => {
                        const style = window.getComputedStyle(el);
                        return style.display !== 'none' && 
                               style.visibility !== 'hidden' && 
                               style.opacity !== '0';
                    }, usernameInput);
                    
                    if (isVisible) {
                        console.log(`Found username field with: ${selector}`);
                        break;
                    }
                }
                usernameInput = null;
            } catch (e) {
                continue;
            }
        }

        if (!usernameInput) {
            throw new Error('Could not find username/email input field. Make sure this is a login page.');
        }

        // Click and type username using evaluate for more reliability
        console.log(`Typing username: ${username}`);
        
        // Move mouse to username field (human-like)
        const usernameBox = await usernameInput.boundingBox();
        if (usernameBox) {
            await page.mouse.move(
                usernameBox.x + usernameBox.width / 2,
                usernameBox.y + usernameBox.height / 2,
                { steps: 10 } // Smooth mouse movement
            );
            await randomDelay(100, 300);
        }
        
        await page.evaluate((el) => {
            el.focus();
            el.click();
        }, usernameInput);
        await randomDelay(300, 600);
        
        // Type with human-like delays
        await humanType(page, username);

        // Find password field
        const passwordSelectors = [
            'input[type="password"]',
            'input[name*="pass" i]',
            'input[id*="pass" i]',
            'input[autocomplete="current-password"]'
        ];

        let passwordInput = null;
        for (const selector of passwordSelectors) {
            try {
                passwordInput = await page.$(selector);
                if (passwordInput) {
                    const isVisible = await page.evaluate(el => {
                        const style = window.getComputedStyle(el);
                        return style.display !== 'none' && 
                               style.visibility !== 'hidden' && 
                               style.opacity !== '0';
                    }, passwordInput);
                    
                    if (isVisible) {
                        console.log(`Found password field with: ${selector}`);
                        break;
                    }
                }
                passwordInput = null;
            } catch (e) {
                continue;
            }
        }

        if (!passwordInput) {
            throw new Error('Could not find password input field. Make sure this is a login page.');
        }

        // Click and type password using evaluate for more reliability
        console.log(`Typing password: ${'*'.repeat(password.length)}`);
        
        // Move mouse to password field (human-like)
        const passwordBox = await passwordInput.boundingBox();
        if (passwordBox) {
            await page.mouse.move(
                passwordBox.x + passwordBox.width / 2,
                passwordBox.y + passwordBox.height / 2,
                { steps: 10 } // Smooth mouse movement
            );
            await randomDelay(100, 300);
        }
        
        await page.evaluate((el) => {
            el.focus();
            el.click();
        }, passwordInput);
        await randomDelay(300, 600);
        
        // Type with human-like delays
        await humanType(page, password);
        
        // Wait a moment after filling password (human would pause)
        console.log('Pausing before clicking submit...');
        await randomDelay(500, 1200);

        // Find and click submit button
        const buttonSelectors = [
            'button[type="submit"]',
            'input[type="submit"]',
            'button:has-text("Login")',
            'button:has-text("Sign in")',
            'button:has-text("Log in")',
            'button:has-text("Submit")',
            '[role="button"][type="submit"]',
            'button'
        ];

        let submitButton = null;
        for (const selector of buttonSelectors) {
            try {
                // Use XPath for text-based selectors as fallback
                if (selector.includes(':has-text')) {
                    const text = selector.match(/\("(.+)"\)/)[1];
                    const buttons = await page.$$('button');
                    for (const btn of buttons) {
                        const btnText = await page.evaluate(el => el.textContent, btn);
                        if (btnText.toLowerCase().includes(text.toLowerCase())) {
                            submitButton = btn;
                            console.log(`Found submit button with text: ${text}`);
                            break;
                        }
                    }
                } else {
                    submitButton = await page.$(selector);
                }
                
                if (submitButton) {
                    const isVisible = await page.evaluate(el => {
                        const style = window.getComputedStyle(el);
                        return style.display !== 'none' && 
                               style.visibility !== 'hidden' && 
                               style.opacity !== '0';
                    }, submitButton);
                    
                    if (isVisible) {
                        console.log(`Found submit button with: ${selector}`);
                        break;
                    }
                }
                submitButton = null;
            } catch (e) {
                continue;
            }
        }

        if (!submitButton) {
            throw new Error('Could not find submit button. The login form might have a different structure.');
        }

        // Highlight the button we're about to click (visual feedback)
        await page.evaluate((btn) => {
            btn.style.border = '3px solid red';
        }, submitButton);
        
        await delay(500); // Let you see which button will be clicked

        // Move mouse to button (human-like)
        const buttonBox = await submitButton.boundingBox();
        if (buttonBox) {
            await page.mouse.move(
                buttonBox.x + buttonBox.width / 2,
                buttonBox.y + buttonBox.height / 2,
                { steps: 15 } // Smooth mouse movement
            );
            await randomDelay(200, 500);
        }

        // Click the submit button and wait for navigation
        console.log('🖱️  CLICKING SUBMIT BUTTON NOW!');
        
        // Use JavaScript click which is more reliable
        await page.evaluate(btn => {
            console.log('Button clicked via JavaScript:', btn);
            btn.click();
        }, submitButton);
        
        console.log('✓ Click executed');
        
        // Wait for navigation or timeout
        try {
            console.log('Waiting for page to navigate...');
            await page.waitForNavigation({ 
                waitUntil: 'domcontentloaded', 
                timeout: 15000 
            });
            console.log('✓ Page navigated after login');
        } catch (navError) {
            console.log('⚠️ No navigation detected, page might update without redirecting');
        }

        // Wait for content to load after login (human would wait to see the page)
        await randomDelay(2000, 4000);

        // Check current URL to see if login was successful
        const currentUrl = page.url();
        console.log(`Current URL after login: ${currentUrl}`);
        
        // Check for common error messages
        const pageText = await page.evaluate(() => document.body.innerText);
        const loginFailed = pageText.toLowerCase().includes('incorrect') || 
                           pageText.toLowerCase().includes('invalid') ||
                           pageText.toLowerCase().includes('wrong password');
        
        if (loginFailed) {
            console.log('⚠️ Warning: Login might have failed - found error keywords on page');
        } else {
            console.log('✓ No obvious login errors detected');
        }

        console.log('Login completed, extracting data...');

        // Extract data from the page using modern methods
        const scrapedData = await page.evaluate(() => {
            // Get page title
            const title = document.title;

            // Get all visible text content
            const content = document.body.innerText;

            // Get all headings
            const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4'))
                .map(h => h.innerText.trim())
                .filter(text => text.length > 0 && text.length < 200)
                .slice(0, 15);

            // Get all links
            const links = Array.from(document.querySelectorAll('a[href]'))
                .map(a => ({
                    text: a.innerText.trim().substring(0, 50),
                    href: a.href
                }))
                .filter(link => link.href.startsWith('http') && link.text.length > 0)
                .slice(0, 20);

            // Get meta description
            const metaDescription = document.querySelector('meta[name="description"]')?.content || '';

            return {
                title,
                content: content.substring(0, 2000), // Limit content size
                headings,
                links,
                metaDescription,
                url: window.location.href
            };
        });

        // Take a high-quality screenshot
        const screenshot = await page.screenshot({ 
            encoding: 'base64',
            fullPage: false,
            type: 'jpeg',
            quality: 90
        });

        await browser.close();

        console.log('Scraping completed successfully');

        // Return the scraped data
        res.json({
            ...scrapedData,
            screenshot: `data:image/png;base64,${screenshot}`,
            success: true,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Scraping error:', error.message);
        
        if (browser) {
            await browser.close().catch(() => {});
        }

        res.status(500).json({ 
            error: error.message || 'Failed to scrape the website',
            details: 'Please verify the URL is correct, the website is accessible, and it has a login form.',
            success: false
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok',
        timestamp: new Date().toISOString(),
        puppeteerVersion: puppeteer.version || 'unknown'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((error, req, res, next) => {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
});