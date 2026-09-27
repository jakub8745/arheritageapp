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

  function clearTimers() {
    clearInterval(pingIntervalId);
    clearTimeout(reconnectTimeoutId);
    pingIntervalId = null;
    reconnectTimeoutId = null;
  }

  function scheduleReconnect() {
    if (!shouldReconnect || !enabled || reconnectTimeoutId !== null) return;
    const delay = Math.min(30000, 1000 * 2 ** reconnectAttempts);
    reconnectAttempts += 1;
    reconnectTimeoutId = setTimeout(() => {
      reconnectTimeoutId = null;
      connect();
    }, delay);
  }

  function connect() {
    if (!enabled) return;
    if (ws && ws.readyState !== WebSocket.CLOSED) return;

    clearTimeout(reconnectTimeoutId);
    reconnectTimeoutId = null;

    let connection;
    try {
      connection = new WebSocket(url);
    } catch (error) {
      onError?.(error);
      scheduleReconnect();
      return;
    }
    ws = connection;

    connection.onopen = () => {
      if (connection !== ws) return;
      reconnectAttempts = 0;
      connection.send(JSON.stringify({ type: "hello" }));
      pingIntervalId = setInterval(() => {
        if (connection.readyState === WebSocket.OPEN) {
          connection.send(JSON.stringify({ type: "ping" }));
        }
      }, 20000);
      onOpen?.();
    };

    connection.onerror = (error) => onError?.(error);

    connection.onclose = () => {
      if (connection !== ws) return;
      clearInterval(pingIntervalId);
      pingIntervalId = null;
      ws = null;
      onClose?.();
      scheduleReconnect();
    };

    connection.onmessage = (event) => {
      try {
        onMessage?.(JSON.parse(event.data));
      } catch (error) {
        onError?.(error);
      }
    };
  }

  function sendJson(payload) {
    if (!enabled || !ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }

  function getReadyState() {
    return ws ? ws.readyState : WebSocket.CLOSED;
  }

  function setShouldReconnect(value) {
    shouldReconnect = Boolean(value);
    if (!shouldReconnect) {
      clearTimeout(reconnectTimeoutId);
      reconnectTimeoutId = null;
    }
  }

  function close() {
    clearTimers();
    if (ws && ws.readyState !== WebSocket.CLOSED) ws.close();
  }

  return { connect, sendJson, getReadyState, setShouldReconnect, close };
}
