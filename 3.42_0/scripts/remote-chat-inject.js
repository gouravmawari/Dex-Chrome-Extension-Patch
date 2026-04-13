// Remote Chat Injector
// This script injects into the Dex side panel to capture/send messages

(function() {
    const CHAT_MESSAGE_EVENT = 'dex-chat-message';

    function log(...args) {
        console.log('[RemoteChat-Inject]', ...args);
    }

    // Listen for messages from background (for sending to Dex)
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        log('Received from background:', request);

        if (request.type === 'remote-chat-message') {
            // Forward message to the chat
            const messageData = request.payload;

            // Try to find the chat input and send the message
            const input = document.querySelector('textarea, [contenteditable="true"], input[type="text"]');
            if (input) {
                messageData.forEach(msg => {
                    if (msg.role === 'user' && msg.parts) {
                        const text = msg.parts.map(p => p.text).join('');
                        input.value = text;

                        // Dispatch input event to trigger React's onChange
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                        input.dispatchEvent(new Event('change', { bubbles: true }));

                        // Find and click send button
                        const sendBtn = document.querySelector('button[type="submit"], button[aria-label*="send"], button:has(svg)');
                        if (sendBtn) {
                            setTimeout(() => {
                                sendBtn.click();
                                log('Message sent to Dex');
                            }, 100);
                        }
                    }
                });
            } else {
                log('No input found in side panel');
            }

            sendResponse({ success: true });
        }

        return true;
    });

    // Monitor for new messages in the chat (this is tricky - depends on React state)
    // Alternative: Listen for DOM changes in the chat area
    function setupMessageObserver() {
        const chatContainer = document.querySelector('.chat-content, .messages, [data-scroll-restoration-id="chat-messages"]');
        if (!chatContainer) {
            log('Chat container not found, retrying...');
            setTimeout(setupMessageObserver, 1000);
            return;
        }

        log('Chat container found:', chatContainer);

        // Use MutationObserver to detect new messages
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.addedNodes.length > 0) {
                    log('New nodes added to chat');
                    // Extract message content and broadcast
                    const newMessages = Array.from(mutation.addedNodes)
                        .filter(node => node.classList?.contains('message') || node.tagName === 'DIV');

                    newMessages.forEach(node => {
                        const text = node.textContent?.trim();
                        if (text) {
                            log('New message detected:', text);
                            chrome.runtime.sendMessage({
                                type: 'remote-chat-new-message',
                                text: text,
                                timestamp: Date.now()
                            });
                        }
                    });
                }
            });
        });

        observer.observe(chatContainer, { childList: true, subtree: true });
    }

    // Start monitoring
    setTimeout(setupMessageObserver, 2000);

    log('Remote Chat Injector initialized');
})();
