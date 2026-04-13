// Remote Chat Handler
// This script adds remote chat capabilities to the Dex extension
// It runs in the background and bridges external messages with the chat system

(function() {
    const MESSAGE_TYPES = {
        TOGGLE_SIDEPANEL: "toggle-sidepanel",
        SIDEBAR_STATUS_QUERY: "sidebar-status-query",
        SIDEBAR_STATUS: "sidebar-status",
        ADD_MESSAGES: "add-messages",
        SET_CHAT_INPUT: "set-chat-input",
        GET_PAGE_CONTENT: "get_page_content",
        NAVIGATE_TO_CHAT: "navigate-to-chat"
    };

    // Store pending messages for active chats
    const pendingMessages = new Map();

    // Log helper
    function log(...args) {
        console.log('[RemoteChat]', ...args);
    }

    // Get the active chat ID from the side panel
    async function getActiveChatId() {
        try {
            const tabs = await chrome.tabs.query({});
            for (const tab of tabs) {
                if (tab.url && tab.url.includes('app.joindex.com') || tab.url && tab.url.includes('localhost:3000')) {
                    return tab.id;
                }
            }
            return null;
        } catch (error) {
            log('Error getting active chat:', error);
            return null;
        }
    }

    // Handle ADD_MESSAGES - send a message to the Dex chat
    async function handleAddMessages(payload) {
        log('ADD_MESSAGES received:', payload);

        // Forward the message to the side panel if it's open
        try {
            await chrome.tabs.sendMessage(payload.tabId || payload.chatTabId, {
                type: 'remote-chat-message',
                payload: payload.messages
            });
            return { success: true, message: 'Message sent to side panel' };
        } catch (error) {
            log('Failed to send to side panel:', error);

            // Alternative: Try to inject the message via storage
            try {
                await chrome.storage.local.set({
                    [`remote_chat_pending_${Date.now()}`]: {
                        messages: payload.messages,
                        timestamp: Date.now()
                    }
                });
                return { success: true, message: 'Message stored for later retrieval' };
            } catch (storageError) {
                return { success: false, error: storageError.message };
            }
        }
    }

    // Handle GET_PAGE_CONTENT
    async function handleGetPageContent(payload) {
        log('GET_PAGE_CONTENT received');

        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]?.id) {
                const results = await chrome.tabs.sendMessage(tabs[0].id, {
                    type: 'get-page-content'
                });
                return { success: true, content: results };
            }
            return { success: false, error: 'No active tab' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Generate message ID
    function generateId() {
        return Math.random().toString(36).slice(2, 14);
    }

    // Get full tab context for the API
    async function getTabContext() {
        try {
            // Get all tabs
            const tabs = await chrome.tabs.query({});

            // Get tab groups
            let groups = [];
            try {
                groups = await chrome.tabGroups.query({});
            } catch (e) {
                log('Tab groups not available');
            }

            // Get active tab
            const activeTabs = await chrome.tabs.query({ active: true });
            const activeTab = activeTabs[0];

            // Get recently viewed tabs (last 10)
            const recentlyViewedTabs = tabs.slice(0, 10);

            // Build the data annotations payload
            const annotations = [
                {
                    type: 'context',
                    context: {
                        id: (activeTab?.id || 'unknown').toString(),
                        display: activeTab?.title || 'Unknown',
                        type: 'tab',
                        url: activeTab?.url || '',
                        favIconUrl: activeTab?.favIconUrl || '',
                        props: {
                            isPdf: false
                        }
                    },
                    isActive: true
                },
                {
                    type: 'openedTabs',
                    tabs: tabs.map(tab => ({
                        id: tab.id.toString(),
                        display: tab.title || 'Untitled',
                        type: 'tab',
                        favIconUrl: tab.favIconUrl || '',
                        url: tab.url || '',
                        props: {
                            index: tab.index,
                            windowId: tab.windowId,
                            lastAccessed: tab.lastAccessed,
                            groupId: tab.groupId || -1,
                            active: tab.active || false,
                            isPdf: false
                        }
                    })),
                    groups: []
                },
                {
                    type: 'recentlyViewedTabs',
                    tabs: recentlyViewedTabs.map((tab, index) => ({
                        url: tab.url || '',
                        tabId: tab.id,
                        title: tab.title || 'Untitled',
                        timestamp: Date.now() - (recentlyViewedTabs.length - index) * 60000
                    }))
                },
                {
                    type: 'recentActions',
                    actions: []
                }
            ];

            log('Tab context:', { tabs: tabs.length, groups: groups.length });

            return annotations;

        } catch (err) {
            log('Error getting tab context:', err);
            return [];
        }
    }

    // Send message directly to Dex API with full context
    async function sendToDexAPI(messageText) {
        log('Sending to Dex API:', messageText);

        const messageId = generateId();
        const textPartId = generateId();
        const annotationPartId = generateId();

        // Get tab context
        const dataAnnotations = await getTabContext();

        // Build the payload with full context - annotations as PARTS
        const payload = {
            messages: [{
                id: messageId,
                role: 'user',
                parts: [
                    {
                        id: textPartId,
                        type: 'text',
                        text: messageText
                    },
                    {
                        type: 'data-annotations',
                        id: annotationPartId,
                        data: dataAnnotations
                    }
                ],
                metadata: {
                    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
                    timezone: 'Asia/Calcutta'
                }
            }],
            id: `Demo${Date.now()}`,
            version: '3.42',
            availableIntegrationNames: []
        };

        log('Full payload with context:', {
            messages: payload.messages.length,
            parts: payload.messages[0].parts.length
        });

        try {
            // Make direct API call with credentials and matching headers
            const response = await fetch('https://app.joindex.com/api/ai/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Referer': 'https://app.joindex.com/',
                    'Sec-Fetch-Site': 'same-origin',
                    'Sec-Fetch-Dest': 'empty',
                    'Sec-Fetch-Mode': 'cors'
                },
                credentials: 'include',
                body: JSON.stringify(payload)
            });

            log('API response status:', response.status);

            if (!response.ok) {
                const errorText = await response.text().catch(() => 'No error body');
                log('API error response:', errorText);
                throw new Error(`API error: ${response.status} - ${errorText}`);
            }

            // Read SSE stream and accumulate response
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            const partTexts = {};
            let finalResponse = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                // Process complete lines
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));

                            // Extract text from message.part.updated
                            if (data.type === 'message.part.updated' && data.properties?.part?.id) {
                                const partId = data.properties.part.id;
                                const text = data.properties.part.text || '';

                                partTexts[partId] = text;
                            }
                        } catch (e) {
                            // Not JSON, skip
                        }
                    }
                }
            }

            // Combine all parts (each part has its full text)
            finalResponse = Object.values(partTexts).join('');
            log('Full response:', finalResponse);

            return { success: true, response: finalResponse };

        } catch (err) {
            log('API call failed:', err);
            throw err;
        }
    }

    // Handle incoming messages from remote-chat via storage
    async function handleIncomingMessage(data) {
        log('Processing incoming message:', data.text);

        try {
            const result = await sendToDexAPI(data.text);
            log('API call successful:', result);

            // Store response for remote-chat to pick up
            const responseKey = `remote_chat_response_${Date.now()}`;
            chrome.storage.local.set({
                [responseKey]: {
                    type: 'assistant_message',
                    text: result.response,
                    timestamp: Date.now()
                }
            });

            return { success: true, response: result.response };
        } catch (err) {
            log('API call failed:', err);
            return { success: false, error: err.message };
        }
    }

    // Message handler
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        log('Message received:', request.type);

        switch (request.type) {
            case MESSAGE_TYPES.SIDEBAR_STATUS_QUERY:
                sendResponse({ status: 'query_received' });
                return true;

            case MESSAGE_TYPES.ADD_MESSAGES:
                handleAddMessages(request.payload || request).then(sendResponse);
                return true;

            case MESSAGE_TYPES.GET_PAGE_CONTENT:
                handleGetPageContent(request.payload).then(sendResponse);
                return true;

            case MESSAGE_TYPES.TOGGLE_SIDEPANEL:
                chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
                    if (tab?.id) {
                        chrome.sidePanel.open({ tabId: tab.id }).then(() => {
                            sendResponse({ success: true, message: 'Side panel opened' });
                        }).catch(err => {
                            sendResponse({ success: false, error: err.message });
                        });
                    }
                });
                return true;

            case 'remote-chat-send':
                // Handle message from remote-chat.html
                handleIncomingMessage(request.payload).then(sendResponse);
                return true;

            default:
                sendResponse({ received: true, type: request.type });
                return true;
        }
    });

    // Listen for storage changes - pick up messages from remote-chat
    chrome.storage.onChanged.addListener(async (changes, namespace) => {
        if (namespace === 'local') {
            for (const [key, change] of Object.entries(changes)) {
                // Handle incoming messages from remote-chat
                if (key.startsWith('remote_chat_incoming_')) {
                    const data = change.newValue;
                    const oldValue = change.oldValue;

                    if (data?.text && !oldValue?.processed) {
                        log('Received incoming message:', data.text);

                        // Mark as processing
                        chrome.storage.local.set({ [key]: { ...data, processed: true, status: 'sending' } });

                        // Call Dex API with full context
                        const result = await handleIncomingMessage(data);

                        // Update status
                        if (result.success) {
                            chrome.storage.local.set({ [key]: { ...data, processed: true, status: 'sent', result } });
                        } else {
                            chrome.storage.local.set({ [key]: { ...data, processed: true, status: 'error', error: result.error } });
                        }
                    }
                }
            }
        }
    });

    log('Remote Chat Handler initialized');
})();
