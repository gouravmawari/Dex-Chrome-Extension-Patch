// Remote Chat Side Panel Script - Direct API with Full Context
// Makes direct API calls to Dex with full browser context (tabs, groups, etc.)

(function() {
    console.log('[RemoteChat-SP] Side panel loading (direct API + full context mode)...');

    function log(...args) {
        console.log('[RemoteChat-SP]', ...args);
    }

    // Track processed messages
    const processedMessages = new Set();

    // Session ID
    let sessionId = `Demo${Date.now()}`;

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
            id: sessionId,
            version: '3.42',
            availableIntegrationNames: []
        };

        log('Full payload with context:', {
            messages: payload.messages.length,
            parts: payload.messages[0].parts.length,
            sessionId: payload.id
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
            const partTexts = {}; // Track text by part ID (each part stores full text)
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

                                // SSE sends full accumulated text, so we replace, not append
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

            // Store response in storage for remote system
            const responseKey = `remote_chat_response_${Date.now()}`;
            chrome.storage.local.set({
                [responseKey]: {
                    type: 'assistant_message',
                    text: finalResponse,
                    timestamp: Date.now()
                }
            });

            return { success: true, response: finalResponse };

        } catch (err) {
            log('API call failed:', err);
            throw err;
        }
    }

    // Listen for remote messages to send
    chrome.storage.onChanged.addListener(async (changes, namespace) => {
        if (namespace === 'local') {
            for (const [key, change] of Object.entries(changes)) {
                // Handle incoming messages from remote system
                if (key.startsWith('remote_chat_incoming_')) {
                    const data = change.newValue;
                    const oldValue = change.oldValue;

                    if (data?.text && !oldValue?.processed) {
                        log('Received remote message:', data.text);

                        // Mark as processed
                        processedMessages.add(key);
                        chrome.storage.local.set({ [key]: { ...data, processed: true, status: 'sending' } });

                        // Call Dex API directly with full context
                        try {
                            const result = await sendToDexAPI(data.text);
                            log('API call successful:', result);
                            chrome.storage.local.set({ [key]: { ...data, processed: true, status: 'sent', result } });
                        } catch (err) {
                            log('API call failed:', err);
                            chrome.storage.local.set({ [key]: { ...data, processed: true, status: 'error', error: err.message } });
                        }
                    }
                }
            }
        }
    });

    // Initialize
    setTimeout(() => {
        log('Side panel initialized with session:', sessionId);
    }, 2000);
})();
