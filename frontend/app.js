// Empathy Engine - Frontend Logic

const API_BASE_URL = window.location.origin;

// DOM Elements
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const uploadSection = document.getElementById('uploadSection');
const previewSection = document.getElementById('previewSection');
const previewImage = document.getElementById('previewImage');
const removeBtn = document.getElementById('removeBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const loadingSection = document.getElementById('loadingSection');
const resultsSection = document.getElementById('resultsSection');
const perspectivesGrid = document.getElementById('perspectivesGrid');
const newImageBtn = document.getElementById('newImageBtn');
const errorSection = document.getElementById('errorSection');
const errorMessage = document.getElementById('errorMessage');
const retryBtn = document.getElementById('retryBtn');

let currentImageBase64 = null;
let currentMimeType = 'image/jpeg';

// ========== EVENT LISTENERS ==========

// Click to upload
dropZone.addEventListener('click', () => fileInput.click());

// File input change
fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
});

// Drag & drop
dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        handleFile(file);
    }
});

// Remove image
removeBtn.addEventListener('click', resetUpload);

// Analyze
analyzeBtn.addEventListener('click', analyzeImage);

// New image
newImageBtn.addEventListener('click', resetAll);

// Retry
retryBtn.addEventListener('click', () => {
    hideAllSections();
    previewSection.classList.remove('hidden');
});

// ========== FUNCTIONS ==========

function handleFile(file) {
    if (!file.type.startsWith('image/')) {
        showError('Please upload an image file (JPG, PNG, WEBP)');
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        showError('Image too large. Maximum size is 10MB.');
        return;
    }

    currentMimeType = file.type;

    const reader = new FileReader();
    reader.onload = (e) => {
        currentImageBase64 = e.target.result.split(',')[1];
        previewImage.src = e.target.result;

        hideAllSections();
        previewSection.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
}

function resetUpload() {
    currentImageBase64 = null;
    currentMimeType = 'image/jpeg';
    fileInput.value = '';
    hideAllSections();
    uploadSection.classList.remove('hidden');
}

function resetAll() {
    resetUpload();
    perspectivesGrid.innerHTML = '';
}

function hideAllSections() {
    uploadSection.classList.add('hidden');
    previewSection.classList.add('hidden');
    loadingSection.classList.add('hidden');
    resultsSection.classList.add('hidden');
    errorSection.classList.add('hidden');
}

async function analyzeImage() {
    if (!currentImageBase64) return;

    hideAllSections();
    loadingSection.classList.remove('hidden');
    analyzeBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/analyze`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                imageBase64: currentImageBase64,
                mimeType: currentMimeType
            })
        });

        const data = await response.json();

        if (!response.ok || data.error) {
            throw new Error(data.error || data.details || 'Analysis failed');
        }

        renderPerspectives(data.perspectives);
        hideAllSections();
        resultsSection.classList.remove('hidden');

    } catch (error) {
        console.error('Analysis error:', error);
        showError(error.message || 'Failed to analyze image. Please check your API key and try again.');
    } finally {
        analyzeBtn.disabled = false;
    }
}

function renderPerspectives(perspectives) {
    perspectivesGrid.innerHTML = '';

    const emotions = ['💜', '💚', '💛', '💙'];
    const observations = ['👁️', '🔍', '✨', '🌿'];

    perspectives.forEach((p, index) => {
        const card = document.createElement('div');
        card.className = 'perspective-card';

        card.innerHTML = `
            <div class="card-header">
                <div class="perspective-number">${index + 1}</div>
                <h3 class="perspective-title">${escapeHtml(p.perspective_title || 'Unknown Perspective')}</h3>
            </div>
            <div class="card-body">
                <p class="narrative">${escapeHtml(p.narrative || 'No narrative available.')}</p>
                <div class="card-meta">
                    <span class="meta-tag emotion">${emotions[index % emotions.length]} ${escapeHtml(p.emotional_tone || 'Unknown')}</span>
                    <span class="meta-tag observation">${observations[index % observations.length]} ${escapeHtml(p.key_observation || 'No observation')}</span>
                </div>
            </div>
        `;

        perspectivesGrid.appendChild(card);
    });
}

function showError(message) {
    errorMessage.textContent = message;
    hideAllSections();
    errorSection.classList.remove('hidden');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Health check on load
fetch(`${API_BASE_URL}/api/health`)
    .then(r => r.json())
    .then(data => console.log('✅ Backend:', data.message))
    .catch(err => console.log('⚠️ Backend not reachable:', err));
