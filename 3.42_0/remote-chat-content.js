// Remote Chat Content Script
// This script bridges the remote-chat.html page with the Dex extension

(function() {
    const MESSAGE_TYPES = {
        TOGGLE_SIDEPANEL: "toggle-sidepanel",
        SIDEBAR_STATUS: "sidebar-status",
        SIDEBAR_STATUS_QUERY: "sidebar-status-query",
        ADD_MESSAGES: "add-messages",
        SET_CHAT_INPUT: "set-chat-input",
        GET_PAGE_CONTENT: "get_page_content"
    };

    // Listen for messages from remote-chat.js
    window.addEventListener('dex-message', (event) => {
        const { type, payload } = event.detail;

        console.log('[RemoteChat] Sending to background:', type, payload);

        chrome.runtime.sendMessage({ type, payload }, (response) => {
            console.log('[RemoteChat] Response from background:', response);

            if (chrome.runtime.lastError) {
                console.error('[RemoteChat] Error:', chrome.runtime.lastError);
                window.dispatchEvent(new CustomEvent('dex-response', {
                    detail: { type, error: chrome.runtime.lastError.message }
                }));
            } else {
                window.dispatchEvent(new CustomEvent('dex-response', {
                    detail: { type, response }
                }));
            }
        });
    });

    // Listen for background messages and forward to page
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        console.log('[RemoteChat] Received from background:', request);

        // Forward to the page
        window.dispatchEvent(new CustomEvent('dex-background-message', {
            detail: request
        }));

        sendResponse({ received: true });
        return true;
    });
})();
