import {
  APConfig,
  BoardPresetId,
  ConnectionSettings,
  RemoteButton,
  RemoteDevice,
} from '../types/ir';

export interface BoardPresetMeta {
  id: BoardPresetId;
  name: string;
  chip: string;
  defaultTxPin: number;
  defaultRxPin: number;
  defaultLedPin: number;
  pinLabels: Record<number, string>;
}

export const BOARD_PRESETS: BoardPresetMeta[] = [
  {
    id: 'nodemcu',
    name: 'NodeMCU v2 / v3 (ESP-12E)',
    chip: 'ESP8266MOD',
    defaultTxPin: 4,
    defaultRxPin: 14,
    defaultLedPin: 2,
    pinLabels: {
      0: 'D3 (GPIO0)',
      2: 'D4 (GPIO2 · LED)',
      4: 'D2 (GPIO4)',
      5: 'D1 (GPIO5)',
      12: 'D6 (GPIO12)',
      13: 'D7 (GPIO13)',
      14: 'D5 (GPIO14)',
      15: 'D8 (GPIO15)',
    },
  },
  {
    id: 'wemos_d1_mini',
    name: 'Wemos D1 Mini',
    chip: 'ESP8266EX',
    defaultTxPin: 4,
    defaultRxPin: 14,
    defaultLedPin: 2,
    pinLabels: {
      0: 'D3 (GPIO0)',
      2: 'D4 (GPIO2 · LED)',
      4: 'D2 (GPIO4)',
      5: 'D1 (GPIO5)',
      12: 'D6 (GPIO12)',
      13: 'D7 (GPIO13)',
      14: 'D5 (GPIO14)',
      15: 'D8 (GPIO15)',
    },
  },
  {
    id: 'esp01',
    name: 'ESP-01 / ESP-01S',
    chip: 'ESP8266EX (8-pin)',
    defaultTxPin: 2,
    defaultRxPin: 0,
    defaultLedPin: 1,
    pinLabels: {
      0: 'GPIO0',
      1: 'GPIO1 (TX)',
      2: 'GPIO2',
      3: 'GPIO3 (RX)',
    },
  },
  {
    id: 'custom',
    name: 'Własna konfiguracja GPIO',
    chip: 'ESP8266',
    defaultTxPin: 4,
    defaultRxPin: 14,
    defaultLedPin: 2,
    pinLabels: {
      0: 'GPIO0',
      2: 'GPIO2',
      4: 'GPIO4',
      5: 'GPIO5',
      12: 'GPIO12',
      13: 'GPIO13',
      14: 'GPIO14',
      15: 'GPIO15',
    },
  },
];

export const DEFAULT_AP_CONFIG: APConfig = {
  boardPreset: 'nodemcu',
  apSsid: 'ESP-IR-Pilot',
  apPassword: 'pilot1234',
  apOpenNetwork: false,
  apHidden: false,
  apChannel: 6,
  apMaxClients: 4,
  apIp: '192.168.4.1',
  apGateway: '192.168.4.1',
  apSubnet: '255.255.255.0',
  captivePortal: true,
  wifiMode: 'AP',
  staSsid: '',
  staPassword: '',
  irTxPin: 4,
  irRxPin: 14,
  statusLedPin: 2,
  irFrequencyKhz: 38,
};

export const DEFAULT_CONNECTION_SETTINGS: ConnectionSettings = {
  endpointUrl: 'http://192.168.4.1',
  mode: 'preview',
  timeoutMs: 2500,
};

export function createPioneerButtons(prefix = 'pxr'): RemoteButton[] {
  return [
    // Wiersz 1: STANDBY/ON, SLEEP, MONO, DISP
    { id: `${prefix}-pwr`, label: 'STANDBY /ON', role: 'power', width: 'quarter', height: 'normal', accent: true, signal: { protocol: 'PIONEER', code: '0x659A38C7', bits: 32 } },
    { id: `${prefix}-sleep`, label: 'SLEEP', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A9867', bits: 32 } },
    { id: `${prefix}-mono`, label: 'MONO', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x25DA7887', bits: 32 } },
    { id: `${prefix}-disp`, label: 'DISP', role: 'info', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AB946', bits: 32 } },

    // Wiersze 2-3: CD (2x), TAPE (2x), TUNER + puste, LINE 1,2 + puste
    {
      id: `${prefix}-cd-dual`,
      label: 'CD',
      role: 'dual',
      width: 'quarter',
      height: 'double',
      dualOrientation: 'vertical',
      primaryLabel: 'CD',
      secondaryLabel: '⏏',
      signal: { protocol: 'PIONEER', code: '0x659A708F', bits: 32 },
      secondarySignal: { protocol: 'PIONEER', code: '0x45BA8A75', bits: 32 },
    },
    {
      id: `${prefix}-tape-dual`,
      label: 'TAPE',
      role: 'dual',
      width: 'quarter',
      height: 'double',
      dualOrientation: 'vertical',
      primaryLabel: 'TAPE',
      secondaryLabel: '⏏',
      signal: { protocol: 'PIONEER', code: '0x659AF00F', bits: 32 },
      secondarySignal: { protocol: 'PIONEER', code: '0x857A4AB5', bits: 32 },
    },
    { id: `${prefix}-tuner`, label: 'TUNER', role: 'source', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A926D', bits: 32 } },
    { id: `${prefix}-spc-r2`, label: 'Puste pole', role: 'spacer', width: 'quarter', height: 'normal', signal: { protocol: 'NEC', code: '0x0', bits: 0 } },
    { id: `${prefix}-line`, label: 'LINE 1,2', role: 'source', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A32CD', bits: 32 } },
    { id: `${prefix}-spc-r3`, label: 'Puste pole', role: 'spacer', width: 'quarter', height: 'normal', signal: { protocol: 'NEC', code: '0x0', bits: 0 } },

    // Wiersze 4-6: Klawiatura numeryczna 1-10/0, >10, CLR
    { id: `${prefix}-1`, label: '1', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A00FF', bits: 32 } },
    { id: `${prefix}-2`, label: '2', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A807F', bits: 32 } },
    { id: `${prefix}-3`, label: '3', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A40BF', bits: 32 } },
    { id: `${prefix}-4`, label: '4', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AC03F', bits: 32 } },
    { id: `${prefix}-5`, label: '5', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A20DF', bits: 32 } },
    { id: `${prefix}-6`, label: '6', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AA05F', bits: 32 } },
    { id: `${prefix}-7`, label: '7', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A609F', bits: 32 } },
    { id: `${prefix}-8`, label: '8', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AE01F', bits: 32 } },
    { id: `${prefix}-9`, label: '9', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A10EF', bits: 32 } },
    { id: `${prefix}-10-0`, label: '10/0', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A906F', bits: 32 } },
    { id: `${prefix}-gt10`, label: '>10', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A02FD', bits: 32 } },
    { id: `${prefix}-clr`, label: 'CLR', role: 'back', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A827D', bits: 32 } },

    // Wiersz 7: ST.WIDE, PROGRAM, RANDOM, REPEAT
    { id: `${prefix}-stwide`, label: 'ST.WIDE', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A7A85', bits: 32 } },
    { id: `${prefix}-prog`, label: 'PROGRAM', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AE916', bits: 32 } },
    { id: `${prefix}-rand`, label: 'RANDOM', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A6996', bits: 32 } },
    { id: `${prefix}-rep`, label: 'REPEAT', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AA956', bits: 32 } },

    // Wiersz 8: puste + SOUND MODE + puste + puste
    { id: `${prefix}-spc-r8a`, label: 'Puste pole', role: 'spacer', width: 'quarter', height: 'normal', signal: { protocol: 'NEC', code: '0x0', bits: 0 } },
    { id: `${prefix}-sndmode`, label: 'SOUND MODE', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A5BA4', bits: 32 } },
    { id: `${prefix}-spc-r8b`, label: 'Puste pole', role: 'spacer', width: 'quarter', height: 'normal', signal: { protocol: 'NEC', code: '0x0', bits: 0 } },
    { id: `${prefix}-spc-r8c`, label: 'Puste pole', role: 'spacer', width: 'quarter', height: 'normal', signal: { protocol: 'NEC', code: '0x0', bits: 0 } },

    // Wiersze 9-10: Odtwarzanie (2x), Przewijanie, Głośność VOL. (2x)
    {
      id: `${prefix}-playstop-dual`,
      label: '◀ ▶',
      role: 'dual',
      width: 'quarter',
      height: 'double',
      dualOrientation: 'vertical',
      primaryLabel: '▶/‖',
      secondaryLabel: '■',
      signal: { protocol: 'PIONEER', code: '0x659AAE51', bits: 32 },
      secondarySignal: { protocol: 'PIONEER', code: '0x659A09F6', bits: 32 },
    },
    { id: `${prefix}-rew`, label: '◀◀', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A29D6', bits: 32 } },
    { id: `${prefix}-ff`, label: '▶▶', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659AC936', bits: 32 } },
    {
      id: `${prefix}-vol-dual`,
      label: 'VOL.',
      role: 'dual',
      width: 'quarter',
      height: 'double',
      dualOrientation: 'vertical',
      primaryLabel: '+',
      secondaryLabel: '-',
      signal: { protocol: 'PIONEER', code: '0x659A50AF', bits: 32 },
      secondarySignal: { protocol: 'PIONEER', code: '0x659AD02F', bits: 32 },
    },
    { id: `${prefix}-prev`, label: '--|◀◀', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A49B6', bits: 32 } },
    { id: `${prefix}-next`, label: '▶▶|+', role: 'custom', width: 'quarter', height: 'normal', signal: { protocol: 'PIONEER', code: '0x659A8976', bits: 32 } },
  ];
}

export const PIONEER_CU_XR056_DEVICE: RemoteDevice = {
  id: 'pioneer-xr056',
  name: 'Pioneer CU-XR056',
  brand: 'Pioneer Hi-Fi · Pioneer/NEC',
  room: 'Salon',
  category: 'audio',
  buttons: createPioneerButtons('pxr'),
};

export const INITIAL_DEVICES: RemoteDevice[] = [
  PIONEER_CU_XR056_DEVICE,
  {
    id: 'tv-salon',
    name: 'Telewizor Salon',
    brand: 'LG / Standard NEC',
    room: 'Salon',
    category: 'tv',
    buttons: [
      { id: 'tv-pwr', label: 'Zasilanie', role: 'power', width: 'third', height: 'normal', accent: true, signal: { protocol: 'NEC', code: '0x20DF10EF', bits: 32 } },
      { id: 'tv-src', label: 'Źródło HDMI', role: 'source', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DFD02F', bits: 32 } },
      { id: 'tv-mute', label: 'Wycisz', role: 'mute', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DF906F', bits: 32 } },
      { id: 'tv-menu', label: 'Menu', role: 'menu', width: 'third', height: 'compact', signal: { protocol: 'NEC', code: '0x20DFC23D', bits: 32 } },
      { id: 'tv-up', label: 'Góra', role: 'up', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DF02FD', bits: 32 } },
      { id: 'tv-info', label: 'Info', role: 'info', width: 'third', height: 'compact', signal: { protocol: 'NEC', code: '0x20DF55AA', bits: 32 } },
      { id: 'tv-left', label: 'Lewo', role: 'left', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DFE01F', bits: 32 } },
      { id: 'tv-ok', label: 'OK', role: 'ok', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DF22DD', bits: 32 } },
      { id: 'tv-right', label: 'Prawo', role: 'right', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DF609F', bits: 32 } },
      { id: 'tv-back', label: 'Wstecz', role: 'back', width: 'third', height: 'compact', signal: { protocol: 'NEC', code: '0x20DF14EB', bits: 32 } },
      { id: 'tv-down', label: 'Dół', role: 'down', width: 'third', height: 'normal', signal: { protocol: 'NEC', code: '0x20DF827D', bits: 32 } },
      { id: 'tv-spacer', label: 'Puste pole', role: 'spacer', width: 'third', height: 'compact', signal: { protocol: 'NEC', code: '0x0', bits: 0 } },
      {
        id: 'tv-vol-dual',
        label: 'Głośność',
        role: 'dual',
        width: 'half',
        height: 'tall',
        dualOrientation: 'vertical',
        primaryLabel: '+',
        secondaryLabel: '-',
        signal: { protocol: 'NEC', code: '0x20DF40BF', bits: 32 },
        secondarySignal: { protocol: 'NEC', code: '0x20DFC03F', bits: 32 },
      },
      {
        id: 'tv-ch-dual',
        label: 'Kanał',
        role: 'dual',
        width: 'half',
        height: 'tall',
        dualOrientation: 'vertical',
        primaryLabel: '+',
        secondaryLabel: '-',
        signal: { protocol: 'NEC', code: '0x20DF00FF', bits: 32 },
        secondarySignal: { protocol: 'NEC', code: '0x20DF807F', bits: 32 },
      },
    ],
  },
  {
    id: 'ac-sypialnia',
    name: 'Klimatyzacja',
    brand: 'Gree / Midea NEC',
    room: 'Sypialnia',
    category: 'ac',
    acState: {
      power: true,
      temp: 22,
      mode: 'Chłodzenie',
      fan: 'Auto',
      swing: true,
    },
    buttons: [
      { id: 'ac-pwr', label: 'Zasilanie', role: 'power', width: 'full', height: 'normal', accent: true, signal: { protocol: 'NEC', code: '0xB24D9F60', bits: 32 } },
      {
        id: 'ac-temp-dual',
        label: 'Temp',
        role: 'dual',
        width: 'half',
        height: 'tall',
        dualOrientation: 'horizontal',
        primaryLabel: '-',
        secondaryLabel: '+',
        signal: { protocol: 'NEC', code: '0xB24D5FA0', bits: 32 },
        secondarySignal: { protocol: 'NEC', code: '0xB24D7F80', bits: 32 },
      },
      { id: 'ac-mode', label: 'Tryb pracy', role: 'mode', width: 'half', height: 'tall', signal: { protocol: 'NEC', code: '0xB24D1FE0', bits: 32 } },
      { id: 'ac-fan', label: 'Wentylator', role: 'fan', width: 'half', height: 'normal', signal: { protocol: 'NEC', code: '0xB24DBF40', bits: 32 } },
      { id: 'ac-swing', label: 'Żaluzje', role: 'swing', width: 'half', height: 'normal', signal: { protocol: 'NEC', code: '0xB24D6B94', bits: 32 } },
    ],
  },
  {
    id: 'soundbar-sony',
    name: 'Soundbar Audio',
    brand: 'Sony SIRC',
    room: 'Salon',
    category: 'audio',
    buttons: [
      { id: 'sb-pwr', label: 'Zasilanie', role: 'power', width: 'third', height: 'normal', accent: true, signal: { protocol: 'SONY', code: '0x540C', bits: 15, repeat: 2 } },
      { id: 'sb-src', label: 'Wejście', role: 'source', width: 'third', height: 'normal', signal: { protocol: 'SONY', code: '0x4B0C', bits: 15, repeat: 2 } },
      { id: 'sb-mute', label: 'Wycisz', role: 'mute', width: 'third', height: 'normal', signal: { protocol: 'SONY', code: '0x140C', bits: 15, repeat: 2 } },
      {
        id: 'sb-vol-dual',
        label: 'Głośność',
        role: 'dual',
        width: 'full',
        height: 'normal',
        dualOrientation: 'horizontal',
        primaryLabel: '-',
        secondaryLabel: '+',
        signal: { protocol: 'SONY', code: '0x640C', bits: 15, repeat: 2 },
        secondarySignal: { protocol: 'SONY', code: '0x240C', bits: 15, repeat: 2 },
      },
      { id: 'sb-prev', label: 'Poprzedni', role: 'prev', width: 'third', height: 'normal', signal: { protocol: 'SONY', code: '0x1C0C', bits: 15, repeat: 2 } },
      { id: 'sb-play', label: 'Odtwarzaj', role: 'play_pause', width: 'third', height: 'normal', signal: { protocol: 'SONY', code: '0x2C0C', bits: 15, repeat: 2 } },
      { id: 'sb-next', label: 'Następny', role: 'next', width: 'third', height: 'normal', signal: { protocol: 'SONY', code: '0x5C0C', bits: 15, repeat: 2 } },
      { id: 'sb-stop', label: 'Stop', role: 'stop', width: 'full', height: 'compact', signal: { protocol: 'SONY', code: '0x0C0C', bits: 15, repeat: 2 } },
    ],
  },
];

export const SAMPLE_CAPTURED_FRAMES = [
  {
    name: 'Samsung TV Power',
    protocol: 'SAMSUNG' as const,
    code: '0xE0E040BF',
    bits: 32,
    raw: [4500, 4500, 560, 1690, 560, 1690, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 1690, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560],
  },
  {
    name: 'LG TV Volume +',
    protocol: 'NEC' as const,
    code: '0x20DF40BF',
    bits: 32,
    raw: [9000, 4500, 560, 560, 560, 560, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 1690, 560, 1690, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 560, 560, 1690, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 1690, 560, 560, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560, 1690, 560],
  },
  {
    name: 'Philips Audio Mute (RC5)',
    protocol: 'RC5' as const,
    code: '0x000D',
    bits: 12,
    raw: [889, 889, 889, 889, 1778, 889, 889, 1778, 1778, 889, 889, 889, 1778, 889, 889, 1778, 889, 889],
  },
];
