import mqtt, { MqttClient } from 'mqtt';
import { MatchState } from '../types/cricket';

export interface PrismOverlayPayload {
  roomCode: string;
  updatedAt: number;
  match: Omit<MatchState, 'undoStack'>;
}

export type SyncConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

const ROOM_STORAGE_PREFIX = 'cricscorer_prism_room_payload_';
const BC_PREFIX = 'cricscorer_prism_bc_';
const MQTT_TOPIC_PREFIX = 'cricscorer/prism/v1/';
const MQTT_REQ_PREFIX = 'cricscorer/prism/req/';
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081'];

let brokerIndex = 0;
let sharedPublisherClient: MqttClient | null = null;
let sharedPublisherStatus: SyncConnectionState = 'connecting';
const publisherListeners = new Set<(status: SyncConnectionState) => void>();
let latestPublished: { roomCode: string; json: string } | null = null;
let activeSubscribedReqRoom: string | null = null;

function notifyPublisherStatus(status: SyncConnectionState) {
  sharedPublisherStatus = status;
  publisherListeners.forEach((cb) => cb(status));
}

function getOrCreatePublisherClient(): MqttClient | null {
  if (typeof window === 'undefined') return null;
  if (sharedPublisherClient) return sharedPublisherClient;

  try {
    notifyPublisherStatus('connecting');
    const client = mqtt.connect(BROKERS[brokerIndex], {
      clientId: `cs_pub_${Math.random().toString(36).slice(2, 10)}`,
      clean: true,
      reconnectPeriod: 2500,
      connectTimeout: 7000,
      keepalive: 25,
    });

    client.on('connect', () => {
      notifyPublisherStatus('connected');
      if (latestPublished) {
        const { roomCode, json } = latestPublished;
        client.publish(`${MQTT_TOPIC_PREFIX}${roomCode}`, json, { retain: true, qos: 1 });
        if (activeSubscribedReqRoom !== roomCode) {
          if (activeSubscribedReqRoom) {
            client.unsubscribe(`${MQTT_REQ_PREFIX}${activeSubscribedReqRoom}`);
          }
          activeSubscribedReqRoom = roomCode;
          client.subscribe(`${MQTT_REQ_PREFIX}${roomCode}`, { qos: 0 });
        }
      }
    });

    client.on('message', (topic) => {
      if (topic.startsWith(MQTT_REQ_PREFIX) && latestPublished) {
        const reqRoom = topic.slice(MQTT_REQ_PREFIX.length);
        if (reqRoom === latestPublished.roomCode) {
          client.publish(`${MQTT_TOPIC_PREFIX}${reqRoom}`, latestPublished.json, {
            retain: true,
            qos: 1,
          });
        }
      }
    });

    client.on('reconnect', () => {
      notifyPublisherStatus('reconnecting');
    });
    client.on('offline', () => notifyPublisherStatus('offline'));
    client.on('error', () => {
      brokerIndex = (brokerIndex + 1) % BROKERS.length;
      notifyPublisherStatus('reconnecting');
    });

    sharedPublisherClient = client;
    return client;
  } catch {
    notifyPublisherStatus('offline');
    return null;
  }
}

export function subscribePublisherSyncStatus(
  cb: (status: SyncConnectionState) => void
): () => void {
  publisherListeners.add(cb);
  cb(sharedPublisherStatus);
  getOrCreatePublisherClient();
  return () => {
    publisherListeners.delete(cb);
  };
}

export function stripUndoForSync(match: MatchState): Omit<MatchState, 'undoStack'> {
  const { undoStack: _unused, ...rest } = match;
  const sanitizeTeam = (team: MatchState['teamA']) =>
    team.logoDataUrl && team.logoDataUrl.length > 45000
      ? { ...team, logoDataUrl: undefined }
      : team;

  return {
    ...rest,
    teamA: sanitizeTeam(rest.teamA),
    teamB: sanitizeTeam(rest.teamB),
  };
}

export function publishToPrismOverlay(roomCode: string, match: MatchState): void {
  const cleanRoom = roomCode.trim().toUpperCase();
  if (!cleanRoom) return;

  const payload: PrismOverlayPayload = {
    roomCode: cleanRoom,
    updatedAt: Date.now(),
    match: stripUndoForSync(match),
  };
  const json = JSON.stringify(payload);
  latestPublished = { roomCode: cleanRoom, json };

  // 1. Instant same-browser localStorage sync
  try {
    localStorage.setItem(`${ROOM_STORAGE_PREFIX}${cleanRoom}`, json);
  } catch {
    // ignore quota errors
  }

  // 2. Instant same-browser BroadcastChannel sync
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(`${BC_PREFIX}${cleanRoom}`);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // ignore
  }

  // 3. Real-time online cross-app / cross-device sync (HiveMQ / Mosquitto WSS with retain + handshake)
  const client = getOrCreatePublisherClient();
  if (client && client.connected) {
    client.publish(`${MQTT_TOPIC_PREFIX}${cleanRoom}`, json, { retain: true, qos: 1 });
    if (activeSubscribedReqRoom !== cleanRoom) {
      if (activeSubscribedReqRoom) {
        client.unsubscribe(`${MQTT_REQ_PREFIX}${activeSubscribedReqRoom}`);
      }
      activeSubscribedReqRoom = cleanRoom;
      client.subscribe(`${MQTT_REQ_PREFIX}${cleanRoom}`, { qos: 0 });
    }
  }
}

export function readRoomPayload(roomCode: string): PrismOverlayPayload | null {
  const cleanRoom = roomCode.trim().toUpperCase();
  if (!cleanRoom) return null;
  try {
    const raw = localStorage.getItem(`${ROOM_STORAGE_PREFIX}${cleanRoom}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PrismOverlayPayload;
    if (parsed && parsed.match) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function subscribeToPrismOverlay(
  roomCode: string,
  onPayload: (payload: PrismOverlayPayload) => void,
  onStatus?: (status: SyncConnectionState) => void
): () => void {
  const cleanRoom = roomCode.trim().toUpperCase();
  const storageKey = `${ROOM_STORAGE_PREFIX}${cleanRoom}`;
  let lastLocalAt = 0;
  let lastCloudAt = 0;

  const emitLocal = (payload: PrismOverlayPayload | null) => {
    if (!payload || !payload.match) return;
    if (payload.updatedAt > lastLocalAt) {
      lastLocalAt = payload.updatedAt;
      onPayload(payload);
    }
  };

  // Initial local read
  emitLocal(readRoomPayload(cleanRoom));

  // Same-browser BroadcastChannel
  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(`${BC_PREFIX}${cleanRoom}`);
      bc.onmessage = (event) => {
        emitLocal(event.data as PrismOverlayPayload);
      };
    }
  } catch {
    bc = null;
  }

  // Same-browser storage event
  const handleStorage = (e: StorageEvent) => {
    if (e.key === storageKey && e.newValue) {
      try {
        emitLocal(JSON.parse(e.newValue) as PrismOverlayPayload);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', handleStorage);

  // Lightweight local poll fallback
  const pollId = window.setInterval(() => {
    const current = readRoomPayload(cleanRoom);
    if (current && current.updatedAt > lastLocalAt) {
      emitLocal(current);
    }
  }, 600);

  // Online Cloud MQTT Subscription (HiveMQ WSS with retain + sync request handshake)
  let subClient: MqttClient | null = null;
  const topic = `${MQTT_TOPIC_PREFIX}${cleanRoom}`;
  const reqTopic = `${MQTT_REQ_PREFIX}${cleanRoom}`;
  try {
    onStatus?.('connecting');
    subClient = mqtt.connect(BROKERS[0], {
      clientId: `cs_sub_${Math.random().toString(36).slice(2, 10)}`,
      clean: true,
      reconnectPeriod: 2500,
      connectTimeout: 7000,
      keepalive: 25,
    });

    subClient.on('connect', () => {
      onStatus?.('connected');
      subClient?.subscribe(topic, { qos: 1 }, () => {
        // Request immediate latest state from any active Scorer in this room
        subClient?.publish(reqTopic, JSON.stringify({ req: Date.now() }), { qos: 0 });
      });
    });

    subClient.on('reconnect', () => onStatus?.('reconnecting'));
    subClient.on('offline', () => onStatus?.('offline'));
    subClient.on('error', () => onStatus?.('reconnecting'));

    subClient.on('message', (_t, message) => {
      try {
        const parsed = JSON.parse(message.toString()) as PrismOverlayPayload;
        if (parsed && parsed.match && parsed.updatedAt !== lastCloudAt) {
          lastCloudAt = parsed.updatedAt;
          onPayload(parsed);
        }
      } catch {
        // ignore malformed packets
      }
    });
  } catch {
    onStatus?.('offline');
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.clearInterval(pollId);
    if (bc) bc.close();
    if (subClient) {
      try {
        subClient.end(true);
      } catch {
        // ignore
      }
    }
  };
}

export function buildPrismOverlayUrl(roomCode: string): string {
  const cleanRoom = encodeURIComponent(roomCode.trim().toUpperCase());
  const url = new URL(window.location.href);
  url.search = `?overlay=1&room=${cleanRoom}`;
  url.hash = '';
  return url.toString();
}
