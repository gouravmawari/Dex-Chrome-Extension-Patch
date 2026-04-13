// Remote Chat Background Handler
// This script runs alongside background.js to handle remote chat routing
// It uses chrome.runtime.onMessage to intercept and forward messages

(function() {
    console.log('[RemoteChat-BG] Background handler loading...');

    // Store the side panel port when it connects
    let sidePanelPort = null;
    let sidePanelReady = false;

    // Listen for connections from side panel
    chrome.runtime.onConnect.addListener((port) => {
        if (port.name === 'remote-chat-sidepanel') {
            console.log('[RemoteChat-BG] Side panel connected');
            sidePanelPort = port;
            sidePanelReady = true;

            port.onMessage.addListener((msg) => {
                console.log('[RemoteChat-BG] Received from side panel:', msg);
                if (msg.type === 'remote-chat-sidepanel-ready') {
                    sidePanelReady = true;
                }
            });

            port.onDisconnect.addListener(() => {
                console.log('[RemoteChat-BG] Side panel disconnected');
                sidePanelPort = null;
                sidePanelReady = false;
            });
        }
    });

    // Listen for messages from remote-chat.html page
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        console.log('[RemoteChat-BG] Received:', request.type);

        if (request.type === 'sidebar-status-query') {
            sendResponse({ status: 'ok', sidePanelReady });
            return true;
        }

        if (request.type === 'remote-chat-send-message') {
            if (sidePanelPort && sidePanelReady) {
                sidePanelPort.postMessage({
                    type: 'remote-chat-send-message',
                    text: request.text
                });
                sendResponse({ success: true });
            } else {
                sendResponse({ success: false, error: 'Side panel not ready' });
            }
            return true;
        }

        if (request.type === 'remote-chat-get-messages') {
            if (sidePanelPort && sidePanelReady) {
                sidePanelPort.postMessage({
                    type: 'remote-chat-get-messages'
                });
                sendResponse({ success: true });
            } else {
                sendResponse({ success: false, error: 'Side panel not ready' });
            }
            return true;
        }

        return false;
    });

    console.log('[RemoteChat-BG] Background handler initialized');
})();
