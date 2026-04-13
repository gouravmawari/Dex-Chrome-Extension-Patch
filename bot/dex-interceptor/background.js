const WS_URL = 'ws://localhost:3001';
const DEX_API_URL = 'https://app.joindex.com/api/ai/chat';

let ws = null;
let attachedTabId = null;
let responseBuffer = '';
let activeRequestId = null;
let debounceTimer = null;

// WebSocket to bridge
function connectWS() {
  if (ws && ws.readyState === WebSocket.OPEN) return;
  ws = new WebSocket(WS_URL);
  ws.onopen = () => console.log('[Interceptor] WS connected');
  ws.onclose = () => setTimeout(connectWS, 3000);
}
connectWS();

function sendToBridge(text) {
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ action: 'dex_response', text: text.trim() }));
    console.log('[Interceptor] Sent:', text.slice(0, 80));
  }
}

// Attach debugger to tabs
async function attachDebugger() {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (!tab.id) continue;
    try {
      await chrome.debugger.attach({ tabId: tab.id }, '1.3');
      await chrome.debugger.sendCommand({ tabId: tab.id }, 'Network.enable', {});
      attachedTabId = tab.id;
      console.log('[Interceptor] Attached to tab', tab.id);
      break;
    } catch (e) { continue; }
  }
}

// Network event handler
chrome.debugger.onEvent.addListener((source, method, params) => {
  if (method === 'Network.requestWillBeSent') {
    const url = params.request?.url || '';
    if (url === DEX_API_URL || url.includes('/api/ai/chat')) {
      console.log('[Interceptor] 🎯 Dex API request detected');
      activeRequestId = params.requestId;
      responseBuffer = '';
    }
  }
  
  if (method === 'Network.dataReceived') {
    if (params.requestId !== activeRequestId) return;
    
    chrome.debugger.sendCommand(source, 'Network.getResponseBody', 
      { requestId: params.requestId },
      (result) => {
        if (chrome.runtime.lastError || !result?.body) return;
        
        const rawText = result.base64Encoded ? atob(result.body) : result.body;
        const parsed = parseResponse(rawText);
        if (parsed) {
          responseBuffer = parsed;
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            if (responseBuffer.trim().length > 10) {
              sendToBridge(responseBuffer);
              responseBuffer = '';
              activeRequestId = null;
            }
          }, 1500);
        }
      }
    );
  }
  
  if (method === 'Network.loadingFinished') {
    if (params.requestId !== activeRequestId) return;
    
    chrome.debugger.sendCommand(source, 'Network.getResponseBody',
      { requestId: params.requestId },
      (result) => {
        if (chrome.runtime.lastError || !result?.body) return;
        
        const rawText = result.base64Encoded ? atob(result.body) : result.body;
        const parsed = parseResponse(rawText);
        if (parsed && parsed.trim().length > 10) {
          clearTimeout(debounceTimer);
          sendToBridge(parsed);
          responseBuffer = '';
          activeRequestId = null;
        }
      }
    );
  }
});

function parseResponse(raw) {
  let text = '';
  const lines = raw.split('\n');
  for (const line of lines) {
    if (!line.startsWith('data:')) continue;
    const jsonStr = line.slice(5).trim();
    if (jsonStr === '[DONE]') continue;
    
    try {
      const obj = JSON.parse(jsonStr);
      const delta = obj?.choices?.[0]?.delta?.content;
      if (delta) { text += delta; continue; }
      const t = obj?.delta?.text || obj?.text || obj?.content;
      if (t) { text += t; continue; }
    } catch (e) {
      if (jsonStr && jsonStr !== '[DONE]') text += jsonStr;
    }
  }
  return text;
}

setTimeout(attachDebugger, 2000);
chrome.tabs.onCreated.addListener(() => { if (!attachedTabId) attachDebugger(); });
