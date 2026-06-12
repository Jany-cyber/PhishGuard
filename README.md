# PhishGuard

PhishGuard is a Microsoft-powered AI scam detection agent built for students, recent graduates, and employees worldwide. It helps detect job scams, fake interview invitations, money scams, phishing links, fake training fees, and fraudulent payment requests.

## What it does
- Analyzes suspicious message text
- Uses Azure OpenAI as the AI provider
- References Foundry IQ as the grounded intelligence layer for accurate scam knowledge
- Highlights real-world scam examples such as fake job offers, fake interviews, winning money scams, training fee scams, phishing emails, and fraudulent payment requests

## Run locally
1. Open `index.html` directly in your browser.

2. Copy `config.example.js` to `config.js` and add your Azure OpenAI settings.

3. `config.example.js` should look like this:

```js
const AZURE_OPENAI_ENDPOINT = 'https://your-resource-name.openai.azure.com';
const AZURE_OPENAI_KEY = 'your_azure_openai_key';
const AZURE_OPENAI_DEPLOYMENT = 'gpt-4.1';
```

4. Reload the page after saving `config.js`.

## Notes
- The UI is labeled "Powered by Microsoft Azure AI".
- The prompt includes Foundry IQ as the grounded intelligence layer for accurate scam detection.
- This version runs entirely in the browser with HTML, CSS, and JavaScript.
- For a server-side implementation, see `.env.example` and protect API keys securely.

## Scam examples included
- Fake job offers from unknown recruiters
- Fake interview links that request login or payment
- Winning money scams asking for fees or personal data
- Phishing emails pretending to be banks, employers, or services
- Fake training fee requests before onboarding
- Fraudulent payment requests from impostor vendors or recruiters
