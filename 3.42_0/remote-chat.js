// Remote Chat - Storage Bridge Version
// Uses chrome.storage as a communication bridge since side panel tabs can't be detected

let messageHistory = [];
let storageListenerAdded = false;

const messagesEl = document.getElementById('messages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const debugInfo = document.getElementById('debugInfo');

function addMessage(text, type = 'system') {
    const msgEl = document.createElement('div');
    msgEl.className = `message ${type}`;

    const timeEl = document.createElement('small');
    timeEl.style.opacity = '0.7';
    timeEl.style.display = 'block';
    timeEl.textContent = new Date().toLocaleTimeString();

    msgEl.appendChild(timeEl);
    msgEl.appendChild(document.createTextNode(text));
    messagesEl.appendChild(msgEl);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    messageHistory.push({ text, type, timestamp: Date.now() });
    if (messageHistory.length > 100) {
        messageHistory = messageHistory.slice(-50);
    }
}

function updateStatus(connected, message) {
    const statusEl = document.getElementById('status');
    statusEl.className = connected ? 'status connected' : 'status disconnected';
    statusEl.textContent = message;
    messageInput.disabled = !connected;
    sendBtn.disabled = !connected;

    debugInfo.innerHTML = `
        <div>Connected: <strong>${connected}</strong></div>
        <div>Status: <strong>${message}</strong></div>
    `;
}

// Send message directly to background script
async function sendMessageViaBackground(messageText) {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage({
            type: 'remote-chat-send',
            payload: { text: messageText, timestamp: Date.now() }
        }, (response) => {
            console.log('[remote-chat] Response received:', response);
            if (chrome.runtime.lastError) {
                console.error('[remote-chat] Runtime error:', chrome.runtime.lastError);
                resolve({ success: false, error: chrome.runtime.lastError.message });
            } else if (response?.success) {
                resolve(response);
            } else {
                resolve({ success: false, error: response?.error || 'Unknown error' });
            }
        });
    });
}

async function testConnection() {
    addMessage('Testing connection...', 'system');

    // Check extension connection
    chrome.runtime.sendMessage({ type: 'sidebar-status-query' }, (response) => {
        if (chrome.runtime.lastError) {
            updateStatus(false, 'Extension not connected');
            addMessage('Cannot connect to extension', 'system');
        } else {
            updateStatus(true, 'Extension connected');
            addMessage(`Extension: ${JSON.stringify(response)}`, 'system');
        }
    });

    // Test storage bridge
    const testKey = `remote_chat_test_${Date.now()}`;
    chrome.storage.local.set({ [testKey]: { timestamp: Date.now() } }, () => {
        setTimeout(() => {
            chrome.storage.local.get(testKey, (result) => {
                if (result[testKey]) {
                    addMessage('Storage bridge working', 'system');
                    chrome.storage.local.remove(testKey);
                }
            });
        }, 500);
    });
}

async function openSidePanel() {
    addMessage('Opening side panel...', 'system');

    chrome.tabs.query({ active: true, currentWindow: true }, async ([activeTab]) => {
        if (!activeTab?.id) {
            addMessage('No active tab found', 'system');
            return;
        }

        try {
            await chrome.sidePanel.open({ tabId: activeTab.id });
            addMessage('Side panel opening requested', 'system');

            // Wait and then test connection
            setTimeout(testConnection, 2500);
        } catch (e) {
            addMessage(`Error: ${e.message}`, 'system');
        }
    });
}

async function sendMessage(messageText) {
    addMessage(`Local: "${messageText}"`, 'user');

    // Show thinking indicator
    const thinkingEl = document.createElement('div');
    thinkingEl.className = 'message system';
    thinkingEl.innerHTML = '<small>Thinking...</small> Generating response';
    messagesEl.appendChild(thinkingEl);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    console.log('[remote-chat] Sending message:', messageText);
    const result = await sendMessageViaBackground(messageText);
    console.log('[remote-chat] Final result:', result);

    // Remove thinking indicator
    thinkingEl.remove();

    if (result.success) {
        // Response comes back in the same callback
        addMessage(result.response, 'assistant');
    } else {
        addMessage(`Failed: ${result.error}`, 'system');
    }
}

async function captureMessages() {
    addMessage('Capture via storage not implemented', 'system');
}

// Listen for storage changes (responses from background script)
if (!storageListenerAdded) {
    storageListenerAdded = true;
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'local') {
            for (const [key, change] of Object.entries(changes)) {
                // Check for response messages from background script
                if (key.startsWith('remote_chat_response_')) {
                    const data = change.newValue;
                    if (data?.type === 'assistant_message' && data?.text) {
                        addMessage(data.text, 'assistant');
                    }
                }
            }
        }
    });
}

// Event Listeners
document.getElementById('testConnectionBtn').addEventListener('click', testConnection);
document.getElementById('openSidePanelBtn').addEventListener('click', openSidePanel);
document.getElementById('captureBtn').addEventListener('click', captureMessages);

document.getElementById('clearBtn').addEventListener('click', () => {
    messagesEl.innerHTML = '<div class="message system">Messages cleared</div>';
    messageHistory = [];
});

sendBtn.addEventListener('click', () => {
    const text = messageInput.value.trim();
    if (text) {
        messageInput.value = '';
        sendMessage(text);
    }
});

messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendBtn.click();
    }
});

// Initial connection check
testConnection();
