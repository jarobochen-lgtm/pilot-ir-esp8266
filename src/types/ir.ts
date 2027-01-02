export type IRProtocol =
  | 'NEC'
  | 'SAMSUNG'
  | 'SONY'
  | 'RC5'
  | 'RC6'
  | 'LG'
  | 'PANASONIC'
  | 'PIONEER'
  | 'JVC'
  | 'SHARP'
  | 'DENON'
  | 'RAW'
  | (string & {});

export type DeviceCategory = 'tv' | 'ac' | 'audio' | 'stb' | 'custom';
export type AppExperienceMode = 'pilot' | 'studio';

export type ButtonRole =
  | 'power'
  | 'mute'
  | 'source'
  | 'menu'
  | 'back'
  | 'info'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ok'
  | 'vol_up'
  | 'vol_down'
  | 'ch_up'
  | 'ch_down'
  | 'play_pause'
  | 'stop'
  | 'prev'
  | 'next'
  | 'temp_up'
  | 'temp_down'
  | 'mode'
  | 'fan'
  | 'swing'
  | 'custom'
  | 'dual'
  | 'spacer'
  | 'macro'
  | 'timer'
  | 'timer_cancel';

export interface IRSignal {
  protocol: IRProtocol;
  code: string; // e.g. "0x20DF10EF"
  bits: number;
  repeat?: number;
  frequencyKhz?: number;
  raw?: number[]; // Microseconds mark/space array when protocol === 'RAW'
}

export type ButtonWidth = 'quarter' | 'third' | 'half' | 'two_thirds' | 'full';
export type ButtonHeight = 'compact' | 'normal' | 'tall' | 'double';
export type DualOrientation = 'vertical' | 'horizontal';

export type ButtonColor =
  | 'default'
  | 'orange'
  | 'red'
  | 'emerald'
  | 'blue'
  | 'violet'
  | 'amber';

export type ButtonCustomIcon =
  | 'none'
  | 'power'
  | 'tv'
  | 'radio'
  | 'speaker'
  | 'lightbulb'
  | 'music'
  | 'disc'
  | 'volume'
  | 'star'
  | 'flame'
  | 'moon'
  | 'home'
  | 'play'
  | 'pause'
  | 'stop'
  | 'skip-back'
  | 'skip-forward'
  | 'settings'
  | 'wifi'
  | 'zap';

export interface RemoteButton {
  id: string;
  label: string;
  role: ButtonRole;
  signal: IRSignal;
  width?: ButtonWidth;
  height?: ButtonHeight;
  accent?: boolean;
  color?: ButtonColor;
  customIcon?: ButtonCustomIcon;
  dualOrientation?: DualOrientation;
  primaryLabel?: string;
  secondaryLabel?: string;
  secondarySignal?: IRSignal;
  macroId?: string;
  timerMinutes?: number;
  timerTargetButtonId?: string;
  timerTargetPart?: 'primary' | 'secondary';
}

export interface RemoteDevice {
  id: string;
  name: string;
  brand: string;
  room: string;
  category: DeviceCategory;
  buttons: RemoteButton[];
  acState?: {
    power: boolean;
    temp: number;
    mode: 'Chłodzenie' | 'Grzanie' | 'Osuszanie' | 'Wentylator' | 'Auto';
    fan: 'Auto' | 'Niski' | 'Średni' | 'Wysoki';
    swing: boolean;
  };
}

export type BoardPresetId = 'nodemcu' | 'wemos_d1_mini' | 'esp01' | 'custom';

export interface APConfig {
  boardPreset: BoardPresetId;
  apSsid: string;
  apPassword: string;
  apOpenNetwork: boolean;
  apHidden: boolean;
  apChannel: number;
  apMaxClients: number;
  apIp: string;
  apGateway: string;
  apSubnet: string;
  captivePortal: boolean;
  wifiMode: 'AP' | 'AP_STA';
  staSsid: string;
  staPassword: string;
  irTxPin: number; // GPIO number (e.g. 4 for D2)
  irRxPin: number; // GPIO number (e.g. 14 for D5)
  statusLedPin: number; // GPIO number (e.g. 2 for D4)
  irFrequencyKhz: number;
  mdnsHostname?: string; // e.g. "ir-salon" -> http://ir-salon.local
}

export interface ConnectionSettings {
  endpointUrl: string; // e.g. http://192.168.4.1
  mode: 'hardware' | 'preview';
  timeoutMs: number;
  strictEndpoint?: boolean;
}

export interface RoomConfig {
  id: string;
  name: string;
  endpointUrl: string; // e.g. http://192.168.1.50 (empty = use global endpointUrl)
}

export interface EspDeviceInfo {
  chipId: string;
  mode: string;
  apSsid: string;
  ip: string;
  staConnected?: boolean;
  staIp?: string;
  staRssi?: number;
  mdns?: string;
  txPin: number;
  rxPin: number;
  uptimeSec: number;
  freeHeap: number;
  hasPilotHtml?: boolean;
  pilotHtmlBytes?: number;
  hasRemotesJson?: boolean;
  remotesJsonBytes?: number;
  fsTotalBytes?: number;
  fsUsedBytes?: number;
}

export interface TransmissionEntry {
  id: string;
  timestamp: string;
  deviceName: string;
  buttonLabel: string;
  signal: IRSignal;
  target: string;
  ok: boolean;
  note: string;
}

export interface CapturedSignal {
  captured: boolean;
  protocol: IRProtocol;
  code: string;
  bits: number;
  raw: number[];
  timestamp: string;
}

export interface MacroStep {
  id: string;
  deviceId: string;
  buttonId: string;
  part?: 'primary' | 'secondary';
  delayAfterMs: number;
}

export interface IRMacro {
  id: string;
  name: string;
  steps: MacroStep[];
}

export interface EspTimerStatus {
  active: boolean;
  remainingSec: number;
  label?: string;
  protocol?: IRProtocol;
  code?: string;
}

export interface FavoriteRef {
  id: string;
  deviceId: string;
  buttonId: string;
  part?: 'primary' | 'secondary';
}

export interface IrDatabaseSource {
  id: string;
  name: string;
  url: string;
}

