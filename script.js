// DOM Elements
const topicInput = document.getElementById('topic-input');
const generateBtn = document.getElementById('generate-btn');
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const closeSettingsBtn = document.getElementById('close-settings');
const saveKeyBtn = document.getElementById('save-key-btn');
const apiKeyInput = document.getElementById('api-key');
const qwenKeyInput = document.getElementById('qwen-key');
const loadingState = document.getElementById('loading-state');
const resultSection = document.getElementById('result-section');
const synopsisContent = document.getElementById('synopsis-content');
const errorMsg = document.getElementById('error-msg');
const referenceModeToggle = document.getElementById('reference-mode');
const manualReferenceSection = document.getElementById('manual-reference-section');
const singleResultContainer = document.getElementById('single-result-container');

// Constants
const STORAGE_KEY = 'cpsp_bot_api_key';
const QWEN_STORAGE_KEY = 'cpsp_bot_qwen_key';

const INTERNAL_KEY = ''; // TODO: Set your internal Gemini key or remove fallback
const NCBI_API_KEY = ''; // TODO: Set your NCBI API key
const SERPAPI_KEY = ''; // TODO: Set your SerpAPI key
const INTERNAL_QWEN_KEY = ''; // TODO: Set your internal Qwen key or remove fallback

// Event Listeners
settingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('hidden');
    apiKeyInput.value = localStorage.getItem(STORAGE_KEY) || '';
    qwenKeyInput.value = localStorage.getItem(QWEN_STORAGE_KEY) || '';
});

closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));

saveKeyBtn.addEventListener('click', () => {
    const geminiKey = apiKeyInput.value.trim();
    const qwenKey = qwenKeyInput.value.trim();

    if (geminiKey) localStorage.setItem(STORAGE_KEY, geminiKey);
    else localStorage.removeItem(STORAGE_KEY);

    if (qwenKey) localStorage.setItem(QWEN_STORAGE_KEY, qwenKey);
    else localStorage.removeItem(QWEN_STORAGE_KEY);

    settingsModal.classList.add('hidden');
    showError(''); // Clear errors
});

// Reference mode toggle handler
referenceModeToggle.addEventListener('change', () => {
    if (referenceModeToggle.checked) {
        // Automatic mode - hide manual reference section
        manualReferenceSection.style.display = 'none';
    } else {
        // Manual mode - show manual reference section
        manualReferenceSection.style.display = 'block';
    }
});

generateBtn.addEventListener('click', handleGenerate);

// Main Logic
async function handleGenerate() {
    const topic = topicInput.value.trim();
    const hospitalInput = document.getElementById('hospital-input');
    const hospital = hospitalInput.value.trim();
    const referencesInput = document.getElementById('references-input');
    const referenceURLs = referencesInput.value.trim();
    const isAutoReferenceMode = referenceModeToggle.checked;

    // Prioritize local storage, but fall back to internal keys
    const apiKey = localStorage.getItem(STORAGE_KEY) || INTERNAL_KEY;
    const qwenApiKey = localStorage.getItem(QWEN_STORAGE_KEY) || INTERNAL_QWEN_KEY;

    if (!hospital) {
        showError('Please enter a Hospital / Institute Name.');
        return;
    }

    if (!topic) {
        showError('Please enter a research topic.');
        return;
    }

    if (!apiKey) {
        settingsModal.classList.remove('hidden');
        showError('Configuration Error: No Gemini API Key found.');
        return;
    }

    // UI Updates
    showError('');
    loadingState.classList.remove('hidden');
    resultSection.classList.add('hidden');
    generateBtn.disabled = true;

    let references = null;
    let qwenError = null;
    let geminiError = null;

    try {
        // Step 1: Get references (either manual or automatic via Qwen/Gemini)
        if (isAutoReferenceMode) {
            // Automatic mode - try Qwen first, fallback to Gemini
            const loadingMsg = document.querySelector('#loading-state p');
            loadingMsg.textContent = 'Fetching references automatically...';

            if (qwenApiKey) {
                try {
                    console.log('[CPSP Bot] Attempting to fetch references via Qwen AI...');
                    loadingMsg.textContent = 'Qwen AI is fetching references...';
                    references = await callQwenForReferences(topic, qwenApiKey);
                    console.log('[CPSP Bot] Qwen successfully fetched references:', references);
                } catch (error) {
                    console.warn('[CPSP Bot] Qwen failed, trying Gemini fallback:', error);
                    qwenError = error.message;

                    // Fallback to Gemini for reference generation
                    try {
                        loadingMsg.textContent = 'Qwen failed, using Gemini for references...';
                        console.log('[CPSP Bot] Using Gemini to generate references...');
                        references = await callGeminiForReferences(topic, apiKey);
                        console.log('[CPSP Bot] Gemini successfully generated references:', references);
                        showError(`ℹ️ Using Gemini for references (Qwen unavailable: ${qwenError})`);
                    } catch (geminiRefError) {
                        console.warn('[CPSP Bot] Both Qwen and Gemini failed for references:', geminiRefError);
                        showError(`⚠️ Could not fetch references automatically. Proceeding without references...`);
                        // Continue without references
                    }
                }
            } else {
                // No Qwen key, use Gemini directly
                try {
                    loadingMsg.textContent = 'Gemini is fetching references...';
                    console.log('[CPSP Bot] No Qwen key, using Gemini for references...');
                    references = await callGeminiForReferences(topic, apiKey);
                    console.log('[CPSP Bot] Gemini successfully generated references:', references);
                } catch (error) {
                    console.warn('[CPSP Bot] Gemini failed to fetch references:', error);
                    showError(`⚠️ Could not fetch references. Proceeding without references...`);
                }
            }
        } else if (referenceURLs) {
            // Manual mode - fetch metadata from provided URLs
            const loadingMsg = document.querySelector('#loading-state p');
            loadingMsg.textContent = 'Fetching reference metadata...';
            references = await fetchReferenceMetadata(referenceURLs);
        }

        // Step 2: Generate synopsis with Gemini (independent of Qwen success/failure)
        const loadingMsg = document.querySelector('#loading-state p');
        loadingMsg.textContent = 'Gemini AI is generating synopsis...';

        let synopsis;
        try {
            console.log('[CPSP Bot] Calling Gemini API for synopsis generation...');
            synopsis = await callGeminiAPI(topic, apiKey, hospital, references);
            console.log('[CPSP Bot] Gemini successfully generated synopsis');

            // Success - render the synopsis
            renderSynopsis(synopsis);

            // If Qwen failed but Gemini succeeded, show a subtle warning
            if (qwenError && isAutoReferenceMode) {
                showError(`✓ Synopsis generated successfully. Note: Qwen reference generation failed (${qwenError}), so no references were included.`);
            }
        } catch (error) {
            console.error('[CPSP Bot] Gemini failed:', error);
            geminiError = error.message;

            // If we have Qwen-generated references, show them even though Gemini failed
            if (references && references.length > 0) {
                const referencesHtml = formatReferencesAsHtml(references);
                synopsisContent.innerHTML = `
                    <div style="padding: 20px; background: #fff3cd; border-left: 4px solid #ffc107; margin-bottom: 20px;">
                        <h3 style="color: #856404; margin-top: 0;">⚠️ Gemini Synopsis Generation Failed</h3>
                        <p style="color: #856404;">${geminiError}</p>
                        <p style="color: #856404;">However, Qwen successfully fetched the following references:</p>
                    </div>
                    ${referencesHtml}
                `;
                singleResultContainer.classList.remove('hidden');
                resultSection.classList.remove('hidden');
                resultSection.scrollIntoView({ behavior: 'smooth' });
            } else {
                throw error; // No references to show, throw the error
            }
        }
    } catch (error) {
        showError(`Generation failed: ${error.message}`);
    } finally {
        loadingState.classList.add('hidden');
        generateBtn.disabled = false;
        document.querySelector('#loading-state p').textContent = 'Analyzing topic & structuring methodology...';
    }
}

// Helper function to format references as HTML
function formatReferencesAsHtml(references) {
    let html = '<div style="padding: 20px;"><h2>References (Vancouver Style)</h2><ol>';
    references.forEach((ref, i) => {
        html += `<li style="margin-bottom: 10px;">
            ${ref.authors}. ${ref.title}. ${ref.journal}. ${ref.year}${ref.volume ? `;${ref.volume}` : ''}${ref.issue ? `(${ref.issue})` : ''}${ref.pages ? `:${ref.pages}` : ''}.
            ${ref.doi ? `doi: ${ref.doi}` : (ref.pmid ? `PMID: ${ref.pmid}` : (ref.url ? `Available from: ${ref.url}` : ``))}
        </li>`;
    });
    html += '</ol></div>';
    return html;
}

// Fetch and parse reference metadata from URLs
async function fetchReferenceMetadata(urlText) {
    const urls = urlText.split('\n').map(u => u.trim()).filter(u => u.length > 0);
    const references = [];

    for (const url of urls) {
        try {
            console.log(`[CPSP Bot] Fetching: ${url}`);
            let metadata;

            // Detect URL type and use appropriate API
            if (url.includes('pubmed.ncbi.nlm.nih.gov') || url.includes('ncbi.nlm.nih.gov')) {
                metadata = await fetchFromPubMed(url);
            } else if (url.includes('doi.org') || url.match(/10\.\d{4,}/)) {
                metadata = await fetchFromDOI(url);
            } else {
                // Generic fallback
                metadata = { url, title: 'Article', authors: 'Author et al', journal: 'Journal', year: '2024', error: true };
            }

            references.push(metadata);
        } catch (error) {
            console.warn(`[CPSP Bot] Failed to fetch ${url}:`, error);
            references.push({ url, title: 'Article', authors: 'Author et al', journal: 'Journal', year: '2024', error: true });
        }
    }

    return references;
}

// Fetch citation data from PubMed using E-utilities API
async function fetchFromPubMed(url) {
    // Extract PMID from URL
    const pmidMatch = url.match(/(?:pubmed\.ncbi\.nlm\.nih\.gov\/|\/pubmed\/)(\d+)/);
    if (!pmidMatch) {
        throw new Error('Could not extract PMID from URL');
    }

    const pmid = pmidMatch[1];
    console.log(`[CPSP Bot] Extracted PMID: ${pmid}`);

    // Use PubMed E-utilities API (efetch) to get citation data with API key
    const apiUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${pmid}&retmode=xml&api_key=${NCBI_API_KEY}`;

    const response = await fetch(apiUrl);
    const xmlText = await response.text();

    // Parse XML
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    // Extract fields from PubMed XML
    const article = xmlDoc.querySelector('PubmedArticle');
    if (!article) {
        throw new Error('Invalid PubMed response');
    }

    // Get title
    const title = article.querySelector('ArticleTitle')?.textContent || 'Untitled';

    // Get authors
    const authorNodes = article.querySelectorAll('Author');
    let authors = [];
    authorNodes.forEach((author, idx) => {
        if (idx < 3) { // First 3 authors
            const lastName = author.querySelector('LastName')?.textContent || '';
            const initials = author.querySelector('Initials')?.textContent || '';
            if (lastName) authors.push(`${lastName} ${initials}`);
        }
    });
    if (authorNodes.length > 3) authors.push('et al');
    const authorsStr = authors.length > 0 ? authors.join(', ') : 'Author et al';

    // Get journal
    const journal = article.querySelector('Journal Title, MedlineTA')?.textContent ||
        article.querySelector('ISOAbbreviation')?.textContent || 'Journal';

    // Get year
    const year = article.querySelector('PubDate Year')?.textContent ||
        article.querySelector('ArticleDate Year')?.textContent || '2024';

    // Get volume, issue, pages
    const volume = article.querySelector('Volume')?.textContent || '';
    const issue = article.querySelector('Issue')?.textContent || '';
    const pages = article.querySelector('MedlinePgn')?.textContent || '';

    // Get DOI
    const doiNode = Array.from(article.querySelectorAll('ArticleId')).find(
        node => node.getAttribute('IdType') === 'doi'
    );
    const doi = doiNode?.textContent || '';

    return { url, title, authors: authorsStr, journal, year, doi, volume, issue, pages };
}

// Fetch citation data from CrossRef API for DOI URLs
async function fetchFromDOI(url) {
    // Extract DOI from URL
    let doi = url.match(/10\.\d{4,9}\/[^\s]+/)?.[0];
    if (!doi) {
        throw new Error('Could not extract DOI from URL');
    }

    console.log(`[CPSP Bot] Extracted DOI: ${doi}`);

    // Use CrossRef API
    const apiUrl = `https://api.crossref.org/works/${encodeURIComponent(doi)}`;

    const response = await fetch(apiUrl);
    const data = await response.json();

    if (!data.message) {
        throw new Error('Invalid CrossRef response');
    }

    const work = data.message;

    // Extract fields
    const title = work.title?.[0] || 'Untitled';

    // Get authors
    let authors = [];
    if (work.author && work.author.length > 0) {
        work.author.slice(0, 3).forEach(author => {
            const family = author.family || '';
            const given = author.given?.charAt(0) || '';
            if (family) authors.push(`${family} ${given}`);
        });
        if (work.author.length > 3) authors.push('et al');
    }
    const authorsStr = authors.length > 0 ? authors.join(', ') : 'Author et al';

    const journal = work['container-title']?.[0] || 'Journal';
    const year = work.published?.['date-parts']?.[0]?.[0]?.toString() || '2024';
    const volume = work.volume || '';
    const issue = work.issue || '';
    const pages = work.page || '';

    return { url, title, authors: authorsStr, journal, year, doi, volume, issue, pages };
}

async function callGeminiAPI(topic, apiKey, hospital, references = null) {
    const prompt = getSynopsisPrompt(topic, hospital, references);

    const models = [
        // Gemini 2.0 models (newest)
        'gemini-2.0-flash-exp',

        // Gemini 1.5 Pro models
        'gemini-1.5-pro',
        'gemini-1.5-pro-latest',
        'gemini-1.5-pro-002',
        'gemini-1.5-pro-001',

        // Gemini 1.5 Flash models (faster)
        'gemini-1.5-flash',
        'gemini-1.5-flash-latest',
        'gemini-1.5-flash-002',
        'gemini-1.5-flash-001',
        'gemini-1.5-flash-8b',
        'gemini-1.5-flash-8b-latest',

        // Experimental models
        'gemini-exp-1206',
        'gemini-exp-1121'
        // Removed deprecated gemini-pro to avoid confusing errors
    ];

    let lastError = null;
    let quotaExceeded = false;

    for (const model of models) {
        if (quotaExceeded) break;

        try {
            console.log(`[CPSP Bot] Attempting generation with model: ${model} `);
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            });

            const data = await response.json();

            if (data.error) {
                const errMsg = data.error.message || 'Unknown Error';
                console.warn(`[CPSP Bot] Model ${model} failed:`, errMsg);

                // Check for Quota Exceeded (429) or Bad Request (400 - often invalid key)
                if (data.error.code === 429 || errMsg.includes('quota') || errMsg.includes('limit')) {
                    lastError = new Error(`🚫 Gemini Quota Exceeded. Please check your billing or try a different key.`);
                    quotaExceeded = true;
                    break;
                }

                if (data.error.code === 400 && (errMsg.includes('API key') || errMsg.includes('valid'))) {
                    lastError = new Error(`🔑 Invalid Gemini API Key. Please check your settings.`);
                    quotaExceeded = true;
                    break;
                }

                lastError = new Error(`Model Error (${model}): ${errMsg}`);
                continue; // Try next model
            }

            if (!data.candidates || !data.candidates[0]) {
                lastError = new Error("No candidates returned from API");
                continue;
            }

            return data.candidates[0].content.parts[0].text;

        } catch (error) {
            console.warn(`[CPSP Bot] Network/Other Error with ${model}:`, error);
            lastError = error;
        }
    }

    // If loop finishes
    throw lastError || new Error("All configured AI models failed. Please check your API Key and Quota.");
}

// Qwen API function to fetch references based on topic
async function callQwenForReferences(topic, apiKey) {
    console.log('[CPSP Bot] Calling Qwen API for reference generation...');

    const prompt = `You are a medical research reference specialist. For the research topic "${topic}", provide exactly 10 recent, relevant medical research references in Vancouver citation style.

CRITICAL REQUIREMENTS:
1. All references must be from 2021-2026
2. Prefer Pakistan/South Asia based studies when available
3. Include PubMed IDs or DOIs for verification
4. Format EXACTLY in Vancouver style

For each reference, provide in this JSON format:
{
  "authors": "LastName Initials, LastName Initials, et al",
  "title": "Article title",
  "journal": "Journal abbreviation",
  "year": "YYYY",
  "volume": "volume number",
  "issue": "issue number",
  "pages": "start-end",
  "doi": "10.xxxx/xxxxx" or "pmid": "12345678"
}

Return ONLY a JSON array of 10 references, nothing else.`;

    // Determine API Provider based on Key Format
    const isOpenRouter = apiKey.startsWith('sk-or-v1-');
    const endpoint = isOpenRouter
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

    // OpenRouter requires standard model names
    const modelName = isOpenRouter ? 'qwen/qwen-2.5-72b-instruct' : 'qwen-plus';

    console.log(`[CPSP Bot] Using provider: ${isOpenRouter ? 'OpenRouter' : 'DashScope'} (${modelName})`);

    try {
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        };

        // Add provider-specific headers
        if (isOpenRouter) {
            headers['HTTP-Referer'] = window.location.href; // Required by OpenRouter
            headers['X-Title'] = 'CPSP Synopsis Bot';
        } else {
            headers['X-DashScope-SSE'] = 'disable'; // Required by DashScope
        }

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                model: modelName,
                messages: [
                    { role: 'system', content: 'You are a medical research reference specialist. Always return valid JSON arrays.' },
                    { role: 'user', content: prompt }
                ]
            })
        });


        if (!response.ok) {
            let errorMessage = `Qwen API Error: ${response.status} ${response.statusText}`;
            try {
                const errorData = await response.json();
                console.error('[CPSP Bot] Qwen API error response:', errorData);
                errorMessage = `Qwen API Error: ${errorData.error?.message || errorData.message || response.statusText}`;
            } catch (e) {
                console.error('[CPSP Bot] Could not parse error response:', e);
            }
            throw new Error(errorMessage);
        }

        const data = await response.json();

        if (!data.choices || !data.choices[0]) {
            throw new Error('No response from Qwen API');
        }

        const content = data.choices[0].message.content;
        console.log('[CPSP Bot] Qwen raw response:', content);

        // Parse the JSON response
        let references;
        try {
            // Try to extract JSON from the response (in case there's extra text)
            const jsonMatch = content.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                references = JSON.parse(jsonMatch[0]);
            } else {
                references = JSON.parse(content);
            }
        } catch (parseError) {
            console.error('[CPSP Bot] Failed to parse Qwen response as JSON:', parseError);
            throw new Error('Qwen returned invalid JSON format');
        }

        if (!Array.isArray(references) || references.length === 0) {
            throw new Error('Qwen did not return any references');
        }

        // Format references to match expected structure
        const formattedReferences = references.map((ref, index) => ({
            url: ref.doi ? `https://doi.org/${ref.doi}` : (ref.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/` : ''),
            title: ref.title || 'Untitled',
            authors: ref.authors || 'Author et al',
            journal: ref.journal || 'Journal',
            year: ref.year || '2024',
            volume: ref.volume || '',
            issue: ref.issue || '',
            pages: ref.pages || '',
            doi: ref.doi || ''
        }));

        console.log('[CPSP Bot] Formatted references:', formattedReferences);
        return formattedReferences;

    } catch (error) {
        console.error('[CPSP Bot] Qwen API call failed:', error);
        throw new Error(`Failed to fetch references from Qwen: ${error.message}`);
    }
}

// Gemini API function to fetch references (fallback when Qwen is unavailable)
async function callGeminiForReferences(topic, apiKey) {
    console.log('[CPSP Bot] Calling Gemini API for reference generation...');

    const prompt = `You are a medical research reference specialist. For the research topic "${topic}", provide exactly 10 recent, relevant medical research references in Vancouver citation style.

CRITICAL REQUIREMENTS:
1. All references must be from 2021-2026
2. Prefer Pakistan/South Asia based studies when available
3. Include PubMed IDs or DOIs for verification
4. Format EXACTLY in Vancouver style

For each reference, provide in this JSON format:
{
  "authors": "LastName Initials, LastName Initials, et al",
  "title": "Article title",
  "journal": "Journal abbreviation",
  "year": "YYYY",
  "volume": "volume number",
  "issue": "issue number",
  "pages": "start-end",
  "doi": "10.xxxx/xxxxx" or "pmid": "12345678"
}

Return ONLY a JSON array of 10 references, nothing else.`;

    const models = [
        'gemini-2.0-flash-exp',
        'gemini-1.5-pro',
        'gemini-1.5-pro-latest',
        'gemini-1.5-flash',
        'gemini-1.5-flash-latest',
        'gemini-1.5-flash-8b',
        'gemini-exp-1206',
        'gemini-exp-1121'
        // Removed gemini-pro
    ];

    let quotaExceeded = false;

    for (const model of models) {
        if (quotaExceeded) break;

        try {
            console.log(`[CPSP Bot] Trying Gemini model for references: ${model}`);
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            });

            const data = await response.json();

            if (data.error) {
                const errMsg = data.error.message || 'Unknown Error';
                console.warn(`[CPSP Bot] Gemini model ${model} failed:`, errMsg);

                // Fail fast on Quota/Key errors
                if (data.error.code === 429 || errMsg.includes('quota') || errMsg.includes('limit')) {
                    quotaExceeded = true;
                    throw new Error(`Gemini Quota Exceeded`);
                }
                if (data.error.code === 400 && (errMsg.includes('API key') || errMsg.includes('valid'))) {
                    quotaExceeded = true;
                    throw new Error(`Invalid Gemini API Key`);
                }

                continue;
            }

            if (!data.candidates || !data.candidates[0]) {
                continue;
            }

            const content = data.candidates[0].content.parts[0].text;
            console.log('[CPSP Bot] Gemini raw response:', content);

            // Parse the JSON response
            let references;
            try {
                const jsonMatch = content.match(/\[[\s\S]*\]/);
                if (jsonMatch) {
                    references = JSON.parse(jsonMatch[0]);
                } else {
                    references = JSON.parse(content);
                }
            } catch (parseError) {
                console.error('[CPSP Bot] Failed to parse Gemini response as JSON:', parseError);
                continue; // Try next model
            }

            if (!Array.isArray(references) || references.length === 0) {
                continue;
            }

            // Format references to match expected structure
            const formattedReferences = references.map((ref) => ({
                url: ref.doi ? `https://doi.org/${ref.doi}` : (ref.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/` : ''),
                title: ref.title || 'Untitled',
                authors: ref.authors || 'Author et al',
                journal: ref.journal || 'Journal',
                year: ref.year || '2024',
                volume: ref.volume || '',
                issue: ref.issue || '',
                pages: ref.pages || '',
                doi: ref.doi || ''
            }));

            console.log('[CPSP Bot] Gemini formatted references:', formattedReferences);
            return formattedReferences;

        } catch (error) {
            console.warn(`[CPSP Bot] Gemini model ${model} error:`, error);
            if (quotaExceeded) throw error; // Re-throw fatal errors
            continue;
        }
    }

    throw new Error(quotaExceeded ? 'Gemini Quota Limited (Try Qwen or new key)' : 'All Gemini models failed to generate references');
}



// Helper to keep prompt consistent across all calls
function getSynopsisPrompt(topic, hospital, references) {
    return `
    You are an expert Medical Research Consultant for the College of Physicians and Surgeons Pakistan (CPSP).
    Task: Write a complete research synopsis for the topic: "${topic}".
    Setting: ${hospital}

    Constraint Checklist & Writing Style (Based on Approved Synopses):
    1. STRICTLY follow the "FORMAT OF SYNOPSIS" guidelines for RTMC submission (2024-2025).
    2. Tone: Formal, academic, and objective. Use passive voice (e.g., "It will be determined", "Data will be collected").
    3. Global & Local Context: The Introduction MUST start with global statistics, followed by Pakistan-specific data, and conclude with the Rationale (gap in knowledge).
    4. Length: Approximately 1000-1200 words.

    CRITICAL USER RULES (FOLLOW THESE EXACTLY):
    1. **OBJECTIVE**: Provide ONE SINGLE, STRONG objective. Avoid multiple secondary objectives unless essential for the study design. Use action verbs like "To determine...", "To assess...", "To compare...".
    2. **OPERATIONAL DEFINITIONS**: You MUST include specific medical CUTOFF SCORES, diagnostic criteria, or standardized scales (e.g., "GOLD criteria for COPD", "Hb < 11 g/dl for anemia", "VAS score > 4 for significant pain", "TNM Staging for Oral Cancer").
    3. **HYPOTHESIS**: Provide a hypothesis for comparative or interventional studies. For descriptive studies, state "Not applicable".
    4. **SETTING**: Use exactly: "${hospital}".
    5. **SAMPLING**: Use "Non-probability consecutive sampling" as the standard technique unless the topic specifically requires otherwise.
    6. **SAMPLE SIZE**:
       Show the calculation using: n = [Z² * p(1-p)] / d²
       - Confidence level: 95% (Z = 1.96)
       - Anticipated proportion (p): Based on a relevant cited study (e.g., p = 0.15).
       - Absolute precision (d): Typically 0.05.
       Include a stepwise calculation showing values plugged into the formula.

    Strict Structure Required (Use these EXACT headings):

    # [Refined Research Title]
    (The title must be concise, in all caps or title case, and include "...at ${hospital}")

    ## 1. INTRODUCTION
    (Include Global magnitude/stats, then Local (Pakistan) context/stats. Clearly state the clinical problem and the Rationale for conducting this study. End with "The purpose of this study is...")

    ## 2. OBJECTIVES
    (One clear, measurable objective.)

    ## 3. OPERATIONAL DEFINITIONS
    (Define all variables/outcomes with measurable cut-offs or clinical criteria.)

    ## 4. HYPOTHESIS
    (Clear statement of expected outcome or "Not applicable".)

    ## 5. MATERIAL AND METHODS
    *   **Study Design**: (e.g., Cross-sectional study, Descriptive case series, etc.)
    *   **Setting**: ${hospital}
    *   **Duration of Study**: (e.g., 6 to 12 months after the approval of synopsis by RTMC)
    *   **Sample Size**: (Detailed calculation using the formula mentioned above)
    *   **Sampling Technique**: Non-probability consecutive sampling.
    *   **Sample Selection**:
        *   *Inclusion criteria*: (3-4 specific points: age range, specific symptoms/diagnosis, consenting patients.)
        *   *Exclusion criteria*: (3-4 specific points: severe comorbidities, previous similar surgery, non-consenting.)
    *   **Data Collection Procedure**: (Detailed steps: Ethical approval -> Informed consent -> Enrollment -> Data gathering via Proforma -> Physical examination/Investigations.)
    *   **Data Analysis Plan**:
        - Software: SPSS version 25.0 or 26.0.
        - Descriptive statistics: Mean ± SD for quantitative variables (age, duration, etc.); Frequency and percentage for qualitative variables (gender, outcome, complications).
        - Inferential analysis: Use appropriate tests (e.g., Chi-square, t-test) for associations, with p-value ≤ 0.05 considered significant.

    ## 6. REFERENCES
    ${references ? `(Vancouver style. Use ONLY these provided references.)\n\n**PROVIDED REFERENCES:**\n${references.map((ref, i) => `${i + 1}. ${ref.authors}. ${ref.title}. ${ref.journal}. ${ref.year}${ref.volume ? `;${ref.volume}` : ''}${ref.issue ? `(${ref.issue})` : ''}${ref.pages ? `:${ref.pages}` : ''}. ${ref.doi ? `doi: ${ref.doi}` : `Available from: ${ref.url}`}`).join('\n')}` : '(Vancouver style. Provide AT LEAST 10 citations. Criteria: Pakistan/Asia based, 2021-2026. Include DOI numbers where possible.)'}

    ## 7. DATA COLLECTION INSTRUMENT (ANNEXURES)

    ### ANNEXURE I: DATA COLLECTION PROFORMA
    (Draw a professional form with Study ID, Demographics, Clinical History, and Outcome Variables relevant to "${topic}". Use underscores for blank fields.)

    ### ANNEXURE II: INFORMED CONSENT FORM (English & Urdu)
    (Standard research consent format, including purpose, procedures, risks, benefits, and voluntary participation statement.)
    `;
}

function renderSynopsis(markdownText) {
    // Convert markdown to HTML using marked.js
    const htmlContent = marked.parse(markdownText);
    synopsisContent.innerHTML = htmlContent;

    singleResultContainer.classList.remove('hidden');

    resultSection.classList.remove('hidden');

    // Scroll to result
    resultSection.scrollIntoView({ behavior: 'smooth' });
}



function showError(msg) {
    if (msg) {
        errorMsg.textContent = msg;
        errorMsg.classList.remove('hidden');
    } else {
        errorMsg.classList.add('hidden');
    }
}

// Utility Functions
function copyToClipboard(elementId, btnElement) {
    const el = document.getElementById(elementId);
    const range = document.createRange();
    range.selectNode(el);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);

    try {
        document.execCommand('copy');
        const originalHTML = btnElement.innerHTML;
        btnElement.innerHTML = '<i class="fa-solid fa-check"></i>';
        setTimeout(() => btnElement.innerHTML = originalHTML, 2000);
    } catch (err) {
        alert('Failed to copy');
    }

    window.getSelection().removeAllRanges();
}

function downloadWord(elementId) {
    const content = document.getElementById(elementId).innerHTML;

    // Create a complete HTML file structure
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' " +
        "xmlns:w='urn:schemas-microsoft-com:office:word' " +
        "xmlns='http://www.w3.org/TR/REC-html40'>" +
        "<head><meta charset='utf-8'><title>CPSP Synopsis</title></head><body>";
    const footer = "</body></html>";
    const sourceHTML = header + content + footer;

    const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
    const fileDownload = document.createElement("a");
    document.body.appendChild(fileDownload);
    fileDownload.href = source;
    fileDownload.download = `CPSP_Synopsis_${elementId.split('-')[0]}.doc`;
    fileDownload.click();
    document.body.removeChild(fileDownload);
}

// Add event listeners for copy/download buttons
document.getElementById('copy-btn').addEventListener('click', (e) => copyToClipboard('synopsis-content', e.currentTarget));
document.getElementById('save-word-btn').addEventListener('click', () => downloadWord('synopsis-content'));

function downloadPDF(elementId) {
    const element = document.getElementById(elementId);
    const opt = {
        margin:       1,
        filename:     `CPSP_Synopsis.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2 },
        jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save();
}

document.getElementById('save-pdf-btn').addEventListener('click', () => downloadPDF('synopsis-content'));
