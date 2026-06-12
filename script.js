const analyzeBtn = document.getElementById('analyzeBtn');
const clearBtn = document.getElementById('clearBtn');
const messageInput = document.getElementById('messageInput');
const resultEl = document.getElementById('result');
const resultsGrid = document.getElementById('resultsGrid');
const totalCountEl = document.getElementById('totalCount');
const safeCountEl = document.getElementById('safeCount');
const riskyCountEl = document.getElementById('riskyCount');
const statsChartEl = document.getElementById('statsChart');

const stats = {
  total: 0,
  safe: 0,
  risky: 0,
  'Job Scam': 0,
  'Fake Interview': 0,
  'Phishing': 0,
  'Money Scam': 0,
  'Training Fee Scam': 0,
  'Fraudulent Payment': 0,
  Other: 0
};

let statsChart;

initializeChart();

analyzeBtn.addEventListener('click', analyzeMessage);
clearBtn.addEventListener('click', clearResults);

async function analyzeMessage() {
  const text = messageInput.value.trim();
  if (!text) {
    showResult('Please paste a message to analyze.', 'neutral');
    return;
  }

  analyzeBtn.disabled = true;
  showResult('Analyzing locally with smart demo mode…', 'neutral');

  try {
    const parsed = await detectMessage(text);
    renderResult(parsed);
    updateStats(parsed);
  } catch (error) {
    showResult(`Error: ${error.message}`, 'risky');
  } finally {
    analyzeBtn.disabled = false;
  }
}

async function detectMessage(text) {
  if (canUseAzureOpenAI()) {
    try {
      const response = await fetch(`${AZURE_OPENAI_ENDPOINT}/openai/deployments/${AZURE_OPENAI_DEPLOYMENT}/chat/completions?api-version=2024-12-01`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': AZURE_OPENAI_KEY
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: 'You are PhishGuard. Return only JSON with riskScore, label, category, explanation, redFlags, advice.' },
            { role: 'user', content: `Analyze this message for scam risk:\n\n${text}` }
          ],
          temperature: 0.0,
          max_tokens: 220,
          top_p: 1.0
        })
      });

      if (!response.ok) {
        throw new Error('Azure quota or endpoint unavailable. Falling back to offline demo mode.');
      }

      const result = await response.json();
      const raw = result?.choices?.[0]?.message?.content || '';
      const parsed = parseJsonFromText(raw);
      if (parsed && typeof parsed.riskScore === 'number') {
        return { ...parsed, mode: 'azure' };
      }
      throw new Error('Azure response could not be parsed. Falling back to offline demo mode.');
    } catch (error) {
      return analyzeOffline(text, error.message);
    }
  }

  return analyzeOffline(text, 'Offline demo mode is active because no Azure key is configured.');
}

function canUseAzureOpenAI() {
  return typeof AZURE_OPENAI_ENDPOINT === 'string' && typeof AZURE_OPENAI_KEY === 'string' &&
    AZURE_OPENAI_ENDPOINT.includes('https://') && AZURE_OPENAI_KEY.trim().length > 0 &&
    !/your_|placeholder|demo/i.test(AZURE_OPENAI_KEY) &&
    typeof AZURE_OPENAI_DEPLOYMENT === 'string' && AZURE_OPENAI_DEPLOYMENT.trim().length > 0;
}

function analyzeOffline(text, statusMessage) {
  const lower = text.toLowerCase();
  const rules = [
    { pattern: /(urgent|act now|immediately|within 24 hours|limited time|today only)/i, weight: 0.12, flag: 'Urgency words that pressure quick action' },
    { pattern: /(click here|verify your account|login now|reset your password|update your details)/i, weight: 0.14, flag: 'Suspicious link or credential request' },
    { pattern: /(payment|fee|transfer|gift card|wire|bitcoin|paypal|bank details|invoice)/i, weight: 0.15, flag: 'Money request or payment demand' },
    { pattern: /(won|prize|claim|free money|congratulations|cash reward)/i, weight: 0.16, flag: 'Prize or money claim language' },
    { pattern: /(interview|recruiter|job offer|remote role|salary)/i, weight: 0.10, flag: 'Job or interview scam pattern' },
    { pattern: /(fake|impersonat|official support|verify via link)/i, weight: 0.12, flag: 'Impersonation or fake authority wording' },
    { pattern: /(secure|verified|company website|hr team|official email)/i, weight: -0.08, flag: 'Legitimate-sounding context' }
  ];

  let riskScore = 0.18;
  const redFlags = [];

  rules.forEach(rule => {
    if (rule.pattern.test(lower)) {
      riskScore += rule.weight;
      if (rule.weight > 0) redFlags.push(rule.flag);
    }
  });

  if (/https?:\/\//.test(lower) && /(login|verify|update|claim)/.test(lower)) riskScore += 0.10;
  if (/password|bank account|ssn|passport|id number/.test(lower)) riskScore += 0.08;
  if (/from our team|we are hiring|hr@/.test(lower) && !/(official|verified|company website)/.test(lower)) riskScore += 0.04;

  riskScore = Math.max(0.05, Math.min(0.96, riskScore));
  const isRisky = riskScore >= 0.55;
  const label = isRisky ? 'Likely Scam' : 'Looks Safe';
  const category = isRisky ? 'Phishing / Fraud' : 'General Message';
  const confidence = Math.round((isRisky ? riskScore : 1 - riskScore) * 100);
  const explanation = isRisky
    ? 'The phrasing matches common scam behavior such as urgency, money requests, or impersonation signals.'
    : 'The message appears ordinary and does not contain strong scam-pattern cues.';
  const advice = isRisky
    ? 'Do not click the link, send payment, or share passwords. Verify the sender through an official website or trusted contact.'
    : 'This looks safe for now, but always verify links, sender identity, and unexpected requests before sharing any data.';

  return {
    riskScore,
    label,
    category,
    explanation,
    redFlags: redFlags.length ? redFlags : ['No major scam cues were found in this message.'],
    advice,
    confidence,
    mode: 'offline',
    statusMessage
  };
}

function clearResults() {
  messageInput.value = '';
  resultEl.textContent = '';
  resultEl.className = 'sr-only';
  if (resultsGrid) resultsGrid.innerHTML = '';
}

function showResult(message, tone) {
  // keep SR-only live region updated for accessibility
  resultEl.textContent = message;
  resultEl.className = 'sr-only';
}

function renderResult(parsed) {
  const score = Math.round(parsed.riskScore * 100);
  const label = parsed.label || 'Unknown';
  const category = parsed.category || 'Other';
  const explanation = parsed.explanation || 'No explanation returned.';
  const tone = parsed.riskScore >= 0.6 ? 'risky' : 'safe';
  const confidence = parsed.confidence || score;
  const modeText = parsed.mode === 'azure' ? 'Azure OpenAI' : 'Offline demo mode';
  showResult(`${label} (${category}) — ${confidence}% confidence. ${explanation}`, tone);
  if (!resultsGrid) return;
  const card = createResultCard({ label, category, confidence, explanation, redFlags: parsed.redFlags || [], advice: parsed.advice || '', tone, modeText });
  resultsGrid.prepend(card);
}

function createResultCard({ label, category, confidence, explanation, redFlags, advice, tone, modeText }) {
  const card = document.createElement('article');
  card.className = `result-card ${tone}`;
  const row = document.createElement('div');
  row.className = 'row';
  const left = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'label';
  title.textContent = label;
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.textContent = `${category} • ${confidence}% confidence • ${modeText}`;
  left.appendChild(title);
  left.appendChild(meta);
  const time = document.createElement('div');
  time.className = 'meta';
  time.textContent = new Date().toLocaleTimeString();
  row.appendChild(left);
  row.appendChild(time);
  const expl = document.createElement('div');
  expl.className = 'explanation';
  expl.textContent = explanation;

  const flags = document.createElement('ul');
  flags.className = 'flag-list';
  redFlags.forEach(flag => {
    const li = document.createElement('li');
    li.textContent = flag;
    flags.appendChild(li);
  });

  const adviceBox = document.createElement('div');
  adviceBox.className = 'advice';
  adviceBox.innerHTML = `<strong>Advice:</strong> ${advice}`;

  card.appendChild(row);
  card.appendChild(expl);
  card.appendChild(flags);
  card.appendChild(adviceBox);
  return card;
}

function updateStats(parsed) {
  stats.total += 1;
  const isRisky = parsed.riskScore >= 0.6;
  stats.safe += isRisky ? 0 : 1;
  stats.risky += isRisky ? 1 : 0;

  const categoryKey = ['Job Scam', 'Fake Interview', 'Phishing', 'Money Scam', 'Training Fee Scam', 'Fraudulent Payment'].includes(parsed.category)
    ? parsed.category
    : 'Other';
  stats[categoryKey] += 1;

  totalCountEl.textContent = stats.total;
  safeCountEl.textContent = stats.safe;
  riskyCountEl.textContent = stats.risky;
  updateChart();
}

function parseJsonFromText(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function initializeChart() {
  statsChart = new Chart(statsChartEl, {
    type: 'bar',
    data: {
      labels: ['Job Scam', 'Fake Interview', 'Phishing', 'Money Scam', 'Training Fee Scam', 'Fraudulent Payment', 'Other'],
      datasets: [{
        label: 'Scam categories detected',
        data: [0, 0, 0, 0, 0, 0, 0],
        backgroundColor: ['#0078D4', '#2B88D8', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b']
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y}` } }
      },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } }
      }
    }
  });
}

function updateChart() {
  statsChart.data.datasets[0].data = [
    stats['Job Scam'],
    stats['Fake Interview'],
    stats['Phishing'],
    stats['Money Scam'],
    stats['Training Fee Scam'],
    stats['Fraudulent Payment'],
    stats['Other']
  ];
  statsChart.update();
}
