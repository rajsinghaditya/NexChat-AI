// DOM Elements
const chatContainer = document.getElementById('chat-container');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const generateImageBtn = document.getElementById('generate-image-btn');
const typingIndicator = document.getElementById('typing-indicator');

// Settings Modal Elements
const settingsModal = document.getElementById('settings-modal');
const settingsBtn = document.getElementById('settings-btn');
const saveKeysBtn = document.getElementById('save-keys-btn');
const openrouterKeyInput = document.getElementById('openrouter-key');
const hfKeyInput = document.getElementById('hf-key');

// State
let openrouterKey = localStorage.getItem('openrouter_key') || '';
let hfKey = localStorage.getItem('hf_key') || '';
let conversationHistory = []; // For storing text context

// OpenRouter model
const TEXT_MODEL = "mistralai/mistral-7b-instruct:free";

// Initialize
function init() {
    // Show settings modal if keys are missing
    if (!openrouterKey || !hfKey) {
        settingsModal.classList.add('active');
    }

    // Load saved keys into inputs
    if (openrouterKey) openrouterKeyInput.value = openrouterKey;
    if (hfKey) hfKeyInput.value = hfKey;

    // Auto-resize textarea
    userInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
    });

    // Enter to send (Shift+Enter for new line)
    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendText();
        }
    });

    sendBtn.addEventListener('click', handleSendText);
    generateImageBtn.addEventListener('click', handleGenerateImage);
    
    settingsBtn.addEventListener('click', () => {
        settingsModal.classList.add('active');
    });

    saveKeysBtn.addEventListener('click', () => {
        openrouterKey = openrouterKeyInput.value.trim();
        hfKey = hfKeyInput.value.trim();
        
        localStorage.setItem('openrouter_key', openrouterKey);
        localStorage.setItem('hf_key', hfKey);
        
        settingsModal.classList.remove('active');
    });
}

// Check for keys before request
function validateKeys(type) {
    if (type === 'text' && !openrouterKey) {
        addMessage('bot', 'Please set your OpenRouter API key in settings to use text generation.', true);
        settingsModal.classList.add('active');
        return false;
    }
    if (type === 'image' && !hfKey) {
        addMessage('bot', 'Please set your Hugging Face API key in settings to use image generation.', true);
        settingsModal.classList.add('active');
        return false;
    }
    return true;
}

// Add message to UI
function addMessage(sender, content, isError = false) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${sender}-message`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    if (isError) {
        contentDiv.style.color = 'var(--danger)';
    }

    if (content instanceof HTMLElement) {
        contentDiv.appendChild(content);
    } else {
        // Simple line break parsing
        contentDiv.innerHTML = content.replace(/\n/g, '<br>');
    }
    
    msgDiv.appendChild(contentDiv);
    chatContainer.appendChild(msgDiv);
    
    // Scroll to bottom
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Show/Hide loading
function toggleLoading(show) {
    if (show) {
        typingIndicator.classList.remove('hidden');
        chatContainer.scrollTop = chatContainer.scrollHeight;
    } else {
        typingIndicator.classList.add('hidden');
    }
}

// Part B & D: Text Generation via OpenRouter
async function queryText(messages) {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${openrouterKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": window.location.href, // Recommended for OpenRouter
            "X-Title": "NexChat AI" // Recommended for OpenRouter
        },
        body: JSON.stringify({
            model: TEXT_MODEL,
            messages: messages
        })
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || "Failed to fetch response");
    }

    return await response.json();
}

async function handleSendText() {
    const text = userInput.value.trim();
    if (!text) return;
    if (!validateKeys('text')) return;

    // Add to UI
    addMessage('user', text);
    
    // Clear input
    userInput.value = '';
    userInput.style.height = 'auto';

    // Add to history
    conversationHistory.push({ role: "user", content: text });

    toggleLoading(true);

    try {
        const result = await queryText(conversationHistory);
        const reply = result.choices[0].message.content;
        
        // Add reply to history
        conversationHistory.push({ role: "assistant", content: reply });
        
        // Render UI
        addMessage('bot', reply);
    } catch (error) {
        addMessage('bot', `Error: ${error.message}`, true);
        // Remove the user message from history so they can try again
        conversationHistory.pop();
    } finally {
        toggleLoading(false);
    }
}

// Part E: Image Generation via Hugging Face
async function generateImage(prompt) {
    const response = await fetch(
        "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-base-1.0",
        {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${hfKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ inputs: prompt }),
        }
    );
    
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to generate image: ${errorText}`);
    }

    return await response.blob();
}

async function handleGenerateImage() {
    const text = userInput.value.trim();
    if (!text) {
        addMessage('bot', 'Please type a prompt to generate an image.', true);
        return;
    }
    if (!validateKeys('image')) return;

    // Add to UI as a special action
    addMessage('user', `[Generate Image]: ${text}`);
    
    // Clear input
    userInput.value = '';
    userInput.style.height = 'auto';

    toggleLoading(true);

    try {
        const imageBlob = await generateImage(text);
        const objectURL = URL.createObjectURL(imageBlob);
        
        // Create image element for UI
        const imgElem = document.createElement('img');
        imgElem.src = objectURL;
        imgElem.alt = `Generated image for: ${text}`;
        
        const wrapperDiv = document.createElement('div');
        wrapperDiv.innerHTML = `<p>Here is your generated image for: <strong>${text}</strong></p>`;
        wrapperDiv.appendChild(imgElem);
        
        addMessage('bot', wrapperDiv);
    } catch (error) {
        addMessage('bot', `Error: ${error.message}`, true);
    } finally {
        toggleLoading(false);
    }
}

// Start app
init();
