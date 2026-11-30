import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";

export function useHospitalWebSocket() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<{ type: string; payload?: unknown; timestamp?: string } | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setConnected(false);
      return;
    }

    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsBase = import.meta.env.VITE_WS_BASE_URL || `${wsProtocol}//${window.location.host}/ws`;
    const wsUrl = `${wsBase}/hospital-updates/?token=${encodeURIComponent(accessToken)}`;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let closedByUser = false;

    const connect = () => {
      try {
        socket = new WebSocket(wsUrl);
        socket.onopen = () => setConnected(true);
        socket.onclose = () => {
          setConnected(false);
          if (!closedByUser) {
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        };
        socket.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === "hospital_event") {
              setLastEvent({ type: msg.event_type, payload: msg.payload, timestamp: msg.timestamp });
              queryClient.invalidateQueries({ queryKey: ["dashboard"] });
              queryClient.invalidateQueries({ queryKey: ["discharges"] });
              queryClient.invalidateQueries({ queryKey: ["clearances"] });
              queryClient.invalidateQueries({ queryKey: ["beds"] });
              queryClient.invalidateQueries({ queryKey: ["ai"] });
            } else if (msg.type === "notification") {
              setLastEvent({ type: "notification", payload: msg.notification });
              queryClient.invalidateQueries({ queryKey: ["notifications"] });
            }
          } catch {
            // ignore non-json frames
          }
        };
      } catch {
        setConnected(false);
      }
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [accessToken, queryClient]);

  return { connected, lastEvent };
}
