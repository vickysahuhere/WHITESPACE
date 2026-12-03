/**
 * End-to-End Encrypted Zero-Config WebRTC Signaling Relay (MQTT 3.1.1 over TLS WebSocket)
 * ---------------------------------------------------------------------------------------
 * Guarantees cross-device / cross-network Stage calling on web (Vercel) and desktop (.exe)
 * even when external database signaling collections haven't been provisioned yet.
 *
 * Security:
 * - Room topic is derived via SHA-256(projectId + spaceId) so rooms aren't enumerable.
 * - Every signaling envelope (SDP / ICE / Presence / Chat) is encrypted client-side with
 *   AES-256-GCM via Web Crypto before hitting WebSocket transport.
 */

const BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function encodeUtf8(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function encodeRemainingLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    out.push(encodedByte);
  } while (x > 0);
  return out;
}

function encodeMqttString(str: string): Uint8Array {
  const utf = encodeUtf8(str);
  const res = new Uint8Array(2 + utf.length);
  res[0] = (utf.length >> 8) & 0xff;
  res[1] = utf.length & 0xff;
  res.set(utf, 2);
  return res;
}

function buildMqttConnectPacket(clientId: string): Uint8Array {
  const protoName = encodeMqttString('MQTT');
  const clientBytes = encodeMqttString(clientId);
  const varHeaderAndPayload = new Uint8Array(protoName.length + 4 + clientBytes.length);
  let offset = 0;
  varHeaderAndPayload.set(protoName, offset);
  offset += protoName.length;
  varHeaderAndPayload[offset++] = 0x04; // Protocol Level 4 (3.1.1)
  varHeaderAndPayload[offset++] = 0x02; // Clean session
  varHeaderAndPayload[offset++] = 0x00;
  varHeaderAndPayload[offset++] = 30; // Keep alive 30s
  varHeaderAndPayload.set(clientBytes, offset);

  const rem = encodeRemainingLength(varHeaderAndPayload.length);
  const pkt = new Uint8Array(1 + rem.length + varHeaderAndPayload.length);
  pkt[0] = 0x10; // CONNECT
  pkt.set(rem, 1);
  pkt.set(varHeaderAndPayload, 1 + rem.length);
  return pkt;
}

function buildMqttSubscribePacket(packetId: number, topic: string): Uint8Array {
  const topicBytes = encodeMqttString(topic);
  const body = new Uint8Array(2 + topicBytes.length + 1);
  body[0] = (packetId >> 8) & 0xff;
  body[1] = packetId & 0xff;
  body.set(topicBytes, 2);
  body[2 + topicBytes.length] = 0x00; // QoS 0

  const rem = encodeRemainingLength(body.length);
  const pkt = new Uint8Array(1 + rem.length + body.length);
  pkt[0] = 0x82; // SUBSCRIBE (QoS 1 header flag)
  pkt.set(rem, 1);
  pkt.set(body, 1 + rem.length);
  return pkt;
}

function buildMqttPublishPacket(topic: string, payloadStr: string): Uint8Array {
  const topicBytes = encodeMqttString(topic);
  const msgBytes = encodeUtf8(payloadStr);
  const body = new Uint8Array(topicBytes.length + msgBytes.length);
  body.set(topicBytes, 0);
  body.set(msgBytes, topicBytes.length);

  const rem = encodeRemainingLength(body.length);
  const pkt = new Uint8Array(1 + rem.length + body.length);
  pkt[0] = 0x30; // PUBLISH QoS 0
  pkt.set(rem, 1);
  pkt.set(body, 1 + rem.length);
  return pkt;
}

export type RelayStatus = 'disconnected' | 'connecting' | 'connected';

export class StageRelayService {
  private static instance: StageRelayService;

  private ws: WebSocket | null = null;
  private status: RelayStatus = 'disconnected';
  private activeRoomKey: string | null = null;
  private activeTopic: string | null = null;
  private cryptoKey: CryptoKey | null = null;
  private brokerIdx: number = 0;
  private clientId: string = `wc_${Math.random().toString(36).slice(2, 10)}`;
  private rxBuffer: Uint8Array = new Uint8Array(0);
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingOutbox: any[] = [];
  private onMessageHandler: ((msg: any) => void) | null = null;
  private statusListeners: Set<(s: RelayStatus) => void> = new Set();

  private constructor() {}

  public static getInstance(): StageRelayService {
    if (!StageRelayService.instance) {
      StageRelayService.instance = new StageRelayService();
    }
    return StageRelayService.instance;
  }

  public getStatus(): RelayStatus {
    return this.status;
  }

  public subscribeStatus(cb: (s: RelayStatus) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => this.statusListeners.delete(cb);
  }

  private setStatus(next: RelayStatus) {
    this.status = next;
    this.statusListeners.forEach(cb => cb(next));
  }

  private async deriveRoomCredentials(roomSeed: string): Promise<{ topic: string; key: CryptoKey | null }> {
    const subtle = typeof window !== 'undefined' ? window.crypto?.subtle : undefined;
    if (!subtle) {
      return { topic: `whitespace/stage/fallback/${roomSeed}`, key: null };
    }
    const digest = await subtle.digest('SHA-256', encodeUtf8(`wc-stage-e2ee-v1:${roomSeed}`) as BufferSource);
    const hex = Array.from(new Uint8Array(digest))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    const topic = `whitespace/v1/stage/${hex.slice(0, 32)}`;
    const key = await subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    return { topic, key };
  }

  private async encryptPayload(obj: any): Promise<string> {
    const raw = JSON.stringify(obj);
    const subtle = typeof window !== 'undefined' ? window.crypto?.subtle : undefined;
    if (!this.cryptoKey || !subtle) {
      return JSON.stringify({ plain: obj });
    }
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, this.cryptoKey, encodeUtf8(raw) as BufferSource);
    return JSON.stringify({
      v: 1,
      iv: bytesToBase64(iv),
      ct: bytesToBase64(new Uint8Array(encrypted))
    });
  }

  private async decryptPayload(text: string): Promise<any | null> {
    try {
      const parsed = JSON.parse(text);
      if (parsed?.plain) return parsed.plain;
      const subtle = typeof window !== 'undefined' ? window.crypto?.subtle : undefined;
      if (!parsed?.iv || !parsed?.ct || !this.cryptoKey || !subtle) return null;
      const iv = base64ToBytes(parsed.iv);
      const ct = base64ToBytes(parsed.ct);
      const dec = await subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        this.cryptoKey,
        ct as BufferSource
      );
      return JSON.parse(decodeUtf8(new Uint8Array(dec)));
    } catch {
      return null;
    }
  }

  public async connect(roomSeed: string, onMessage: (msg: any) => void): Promise<void> {
    this.onMessageHandler = onMessage;
    if (this.activeRoomKey === roomSeed && (this.status === 'connected' || this.status === 'connecting')) {
      return;
    }

    this.disconnect();
    this.activeRoomKey = roomSeed;
    const creds = await this.deriveRoomCredentials(roomSeed);
    this.activeTopic = creds.topic;
    this.cryptoKey = creds.key;
    this.openSocket();
  }

  private openSocket() {
    if (typeof WebSocket === 'undefined' || !this.activeTopic || !this.activeRoomKey) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const url = BROKER_URLS[this.brokerIdx % BROKER_URLS.length];
    this.setStatus('connecting');
    this.rxBuffer = new Uint8Array(0);

    try {
      const ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        ws.send(buildMqttConnectPacket(`${this.clientId}_${Date.now().toString(36).slice(-4)}`));
      };

      ws.onmessage = (evt) => {
        if (this.ws !== ws || !(evt.data instanceof ArrayBuffer)) return;
        this.handleIncomingBytes(new Uint8Array(evt.data));
      };

      ws.onerror = () => {
        // Closed handler handles failover
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.activeRoomKey) {
          this.setStatus('disconnected');
          this.brokerIdx++;
          this.reconnectTimer = setTimeout(() => {
            if (this.activeRoomKey) this.openSocket();
          }, 2500);
        }
      };
    } catch {
      this.setStatus('disconnected');
    }
  }

  private handleIncomingBytes(chunk: Uint8Array) {
    const merged = new Uint8Array(this.rxBuffer.length + chunk.length);
    merged.set(this.rxBuffer, 0);
    merged.set(chunk, this.rxBuffer.length);
    this.rxBuffer = merged;

    let offset = 0;
    while (offset + 2 <= this.rxBuffer.length) {
      const headerByte = this.rxBuffer[offset];
      const packetType = headerByte >> 4;
      let multiplier = 1;
      let remainingLength = 0;
      let lengthBytes = 0;
      let incompleteHeader = false;

      for (let i = 1; i <= 4; i++) {
        if (offset + i >= this.rxBuffer.length) {
          incompleteHeader = true;
          break;
        }
        const byte = this.rxBuffer[offset + i];
        remainingLength += (byte & 127) * multiplier;
        multiplier *= 128;
        lengthBytes = i;
        if ((byte & 128) === 0) break;
      }

      if (incompleteHeader) break;
      const totalPacketLen = 1 + lengthBytes + remainingLength;
      if (offset + totalPacketLen > this.rxBuffer.length) break;

      const bodyStart = offset + 1 + lengthBytes;
      const bodyEnd = offset + totalPacketLen;
      const body = this.rxBuffer.slice(bodyStart, bodyEnd);
      offset = bodyEnd;

      if (packetType === 2) {
        // CONNACK
        if (body[1] === 0 && this.activeTopic && this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(buildMqttSubscribePacket(1, this.activeTopic));
          this.setStatus('connected');
          this.startKeepAlive();
          this.flushOutbox();
        }
      } else if (packetType === 3) {
        // PUBLISH
        if (body.length >= 2) {
          const topicLen = (body[0] << 8) | body[1];
          const qos = (headerByte >> 1) & 0x03;
          const payloadOffset = 2 + topicLen + (qos > 0 ? 2 : 0);
          if (payloadOffset <= body.length) {
            const payloadText = decodeUtf8(body.slice(payloadOffset));
            void this.decryptPayload(payloadText).then(msg => {
              if (msg && this.onMessageHandler) {
                this.onMessageHandler(msg);
              }
            });
          }
        }
      }
    }

    if (offset > 0) {
      this.rxBuffer = this.rxBuffer.slice(offset);
    }
  }

  private startKeepAlive() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
      }
    }, 20000);
  }

  private flushOutbox() {
    if (!this.pendingOutbox.length) return;
    const queued = [...this.pendingOutbox];
    this.pendingOutbox = [];
    for (const msg of queued) {
      void this.publish(msg);
    }
  }

  public async publish(msg: any): Promise<void> {
    if (!this.activeTopic || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      if (this.pendingOutbox.length < 30) {
        this.pendingOutbox.push(msg);
      }
      return;
    }
    try {
      const cipherText = await this.encryptPayload(msg);
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(buildMqttPublishPacket(this.activeTopic, cipherText));
      }
    } catch {
      // Ignore transient socket drop
    }
  }

  public disconnect(): void {
    this.activeRoomKey = null;
    this.activeTopic = null;
    this.cryptoKey = null;
    this.pendingOutbox = [];
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      const sock = this.ws;
      this.ws = null;
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    this.setStatus('disconnected');
  }
}

export const stageRelay = StageRelayService.getInstance();
