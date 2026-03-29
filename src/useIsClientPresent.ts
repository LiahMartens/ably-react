import { useEffect, useRef, useState } from "react";
import { useCallbackRef } from "use-auto-callback-ref";
import { useChannelStatus } from "./useChannelStatus.js";
import { ErrorInfo, PresenceMessage, RealtimeChannel } from "ably";

// can be used to determine whether a client is present on a specific channel
export function useIsClientPresent(
  channel: RealtimeChannel | null,
  clientId: string,
  onError?: (error: ErrorInfo) => void,
) {
  const channelStatus = useChannelStatus(channel);
  const updatePresenceTimeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPresent, setIsPresent] = useState(false);

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const updateClientPresenceRef = useCallbackRef(() => {
    if (updatePresenceTimeoutIdRef.current) {
      clearTimeout(updatePresenceTimeoutIdRef.current);
      updatePresenceTimeoutIdRef.current = null;
    }

    updatePresenceTimeoutIdRef.current = setTimeout(() => {
      channel?.presence
        .get({ clientId, waitForSync: true })
        .then((pr) => setIsPresent(pr.length > 0))
        .catch((err: ErrorInfo) => onErrorRef.current?.(err));
    }, 300);
  }, [clientId, updatePresenceTimeoutIdRef]);

  useEffect(() => {
    // attach handler
    const handler = (message: PresenceMessage) => {
      if (message.clientId === clientId) {
        // need to also fetch the actual presence (https://ably.com/tutorials/presence#tutorial-step-5)
        // the presence events can come in out of sync
        updateClientPresenceRef.current();
      }
    };

    channel?.on("attached", updateClientPresenceRef.current);
    channel?.on("update", updateClientPresenceRef.current);
    channel?.presence.subscribe(handler).catch((err: ErrorInfo) => {
      // trigger error handler
      if (err) onErrorRef.current?.(err);
      // check if client is already present
      channel?.presence
        .get({ clientId, waitForSync: true })
        .then((pr) => setIsPresent(pr.length > 0))
        .catch((err: ErrorInfo) => onErrorRef.current?.(err));
    });

    return () => {
      channel?.off("attached", updateClientPresenceRef.current);
      channel?.off("update", updateClientPresenceRef.current);
      channel?.presence.unsubscribe(handler);
    };
  }, [channel, channelStatus, clientId, onErrorRef]);

  return isPresent;
}
