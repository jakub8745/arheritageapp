export function createWebSocketManager({
  url,
  enabled,
  onMessage,
  onOpen,
  onClose,
  onError,
}) {
  let ws = null;
  let pingIntervalId = null;
  let reconnectTimeoutId = null;
  let reconnectAttempts = 0;
  let shouldReconnect = true;

  function cleanupTimers() {
    if (pingIntervalId) {
      clearInterval(pingIntervalId);
      pingIntervalId = null;
    }
    if (reconnectTimeoutId) {
      clearTimeout(reconnectTimeoutId);
      reconnectTimeoutId = null;
    }
  }

  function connect() {
    if (!enabled) return;

    if (ws) {
      try {
        ws.close();
      } catch (_) {
        // Best-effort cleanup.
      }
    }

    cleanupTimers();
    ws = new WebSocket(url);

    ws.onopen = () => {
      reconnectAttempts = 0;
      ws.send(JSON.stringify({ type: "hello" }));
      pingIntervalId = setInterval(() => {
        ws.send(JSON.stringify({ type: "ping" }));
      }, 20000);
      if (onOpen) onOpen();
    };

    ws.onerror = (error) => {
      if (onError) onError(error);
    };

    ws.onclose = () => {
      cleanupTimers();
      if (onClose) onClose();

      if (shouldReconnect && enabled) {
        const delay = Math.min(30000, 1000 * Math.pow(2, reconnectAttempts));
        reconnectAttempts += 1;
        reconnectTimeoutId = setTimeout(() => {
          connect();
        }, delay);
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (onMessage) onMessage(data);
      } catch (_) {
        // Ignore malformed messages.
      }
    };
  }

  function sendJson(payload) {
    if (!enabled || !ws || ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    ws.send(JSON.stringify(payload));
    return true;
  }

  function getReadyState() {
    return ws ? ws.readyState : WebSocket.CLOSED;
  }

  function setShouldReconnect(value) {
    shouldReconnect = value;
  }

  function close() {
    cleanupTimers();
    if (ws) {
      try {
        ws.close();
      } catch (_) {
        // Best-effort cleanup.
      }
    }
  }

  return {
    connect,
    sendJson,
    getReadyState,
    setShouldReconnect,
    close,
  };
}
