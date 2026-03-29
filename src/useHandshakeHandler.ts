import { useEffect } from "react";
import { waitForAttached } from "./utils/index.js";
import { InboundMessage, RealtimeChannel } from "ably";

export function useHandshakeHandler(channel: RealtimeChannel | null) {
  useEffect(() => {
    if (channel) {
      const handler = (message: InboundMessage) => {
        if (message.name === "__ably-react__handshake__initiate") {
          channel.publish("__ably-react__handshake__callback", message.data);
        }
      };
      const promise = waitForAttached(channel);
      promise.then(() => {
        channel.subscribe(handler);
      });

      return () => {
        promise.cancel();
        channel.unsubscribe(handler);
      };
    }

    return () => {};
  }, [channel]);
}
