import { BOARD_PRESETS } from '../data/presets';
import { APConfig } from '../types/ir';
import { useI18n } from '../i18n';

interface IrWiringSchematicProps {
  apConfig: APConfig;
  compact?: boolean;
}

export function formatGpioSchematicLabel(
  boardPresetId: APConfig['boardPreset'],
  pin: number,
  role: 'TX' | 'RX'
): string {
  const preset = BOARD_PRESETS.find((b) => b.id === boardPresetId);
  const raw = preset?.pinLabels[pin];
  if (raw) {
    // Convert "D2 (GPIO4)" -> "D2 · GPIO4 (TX)" and strip trailing role tags like "(TX)" / "(RX)" / "· LED"
    const match = raw.match(/^([A-Za-z0-9]+)\s*\((GPIO\d+)[^)]*\)$/);
    if (match) {
      return `${match[1]} · ${match[2]} (${role})`;
    }
    const gpioOnly = raw.match(/^(GPIO\d+)/);
    if (gpioOnly) {
      return `${gpioOnly[1]} (${role})`;
    }
  }
  return `GPIO${pin} (${role})`;
}

export function getBoardSchematicSubtitle(
  boardPresetId: APConfig['boardPreset'],
  customLabel: string
): string {
  switch (boardPresetId) {
    case 'nodemcu':
      return 'NodeMCU / ESP-12E';
    case 'wemos_d1_mini':
      return 'Wemos D1 Mini';
    case 'esp01':
      return 'ESP-01 / ESP-01S';
    case 'custom':
    default:
      return customLabel;
  }
}

export function IrWiringSchematic({ apConfig, compact = false }: IrWiringSchematicProps) {
  const { t } = useI18n();
  const txLabel = formatGpioSchematicLabel(apConfig.boardPreset, apConfig.irTxPin, 'TX');
  const rxLabel = formatGpioSchematicLabel(apConfig.boardPreset, apConfig.irRxPin, 'RX');
  const boardSubtitle = getBoardSchematicSubtitle(
    apConfig.boardPreset,
    t('fw.svg.customBoard')
  );
  const khz = apConfig.irFrequencyKhz || 38;
  const hasConflict = apConfig.irTxPin === apConfig.irRxPin;

  const fontStack = 'ui-sans-serif, system-ui, -apple-system, sans-serif';
  const monoStack = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  return (
    <svg
      viewBox="0 0 920 540"
      role="img"
      aria-label={t('fw.schematicAlt')}
      className="w-full h-auto block select-none bg-white rounded-lg"
    >
      {/* Header Title (clear of +5 V rail) */}
      <text
        x="24"
        y="36"
        fontSize="17"
        fontWeight="700"
        fill="#09090b"
        fontFamily={fontStack}
      >
        {t('fw.svg.title')}
      </text>

      {/* Subtle active board + pin summary chip at top-right */}
      <rect
        x="674"
        y="16"
        width="222"
        height="28"
        rx="8"
        fill={hasConflict ? '#fef3c7' : '#fff7ed'}
        stroke={hasConflict ? '#f59e0b' : '#fdba74'}
        strokeWidth="1.25"
      />
      <text
        x="785"
        y="34"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="600"
        fill={hasConflict ? '#92400e' : '#9a3412'}
        fontFamily={monoStack}
      >
        TX GPIO{apConfig.irTxPin} · RX GPIO{apConfig.irRxPin} · {khz} kHz
      </text>

      {/* +5 V rail and R2 resistor */}
      <circle cx="574" cy="64" r="4.5" fill="#ffffff" stroke="#18181b" strokeWidth="2.2" />
      <text
        x="592"
        y="69"
        fontSize="14.5"
        fontWeight="700"
        fill="#18181b"
        fontFamily={fontStack}
      >
        +5 V
      </text>
      <path
        d="M574 69 L574 78 L585 83 L563 91 L585 99 L563 107 L585 115 L574 120 L574 129"
        fill="none"
        stroke="#18181b"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <text
        x="604"
        y="102"
        fontSize="14"
        fontWeight="700"
        fill="#18181b"
        fontFamily={fontStack}
      >
        R2 22 Ω *
      </text>

      {/* IR LED D1 (pointing down) */}
      <polygon
        points="557,129 591,129 574,154"
        fill="#18181b"
        stroke="#18181b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <line x1="556" y1="155" x2="592" y2="155" stroke="#18181b" strokeWidth="3" strokeLinecap="round" />
      {/* A / K pin labels */}
      <text x="602" y="130" fontSize="11.5" fontWeight="600" fill="#3f3f46" fontFamily={fontStack}>
        A
      </text>
      <text x="602" y="160" fontSize="11.5" fontWeight="600" fill="#3f3f46" fontFamily={fontStack}>
        K
      </text>
      {/* Emitted IR rays */}
      <g stroke="#ea580c" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <line x1="612" y1="146" x2="629" y2="129" />
        <polyline points="622,129 629,129 629,136" />
        <line x1="618" y1="154" x2="635" y2="137" />
        <polyline points="628,137 635,137 635,144" />
      </g>
      <text
        x="648"
        y="147"
        fontSize="14"
        fontWeight="700"
        fill="#18181b"
        fontFamily={fontStack}
      >
        {t('fw.svg.ledLabel')}
      </text>

      {/* Transistor Q1 2N2222 (NPN) */}
      <line x1="574" y1="155" x2="574" y2="174" stroke="#18181b" strokeWidth="2.4" />
      <circle cx="556" cy="208" r="38" fill="#ffffff" stroke="#18181b" strokeWidth="2.4" />
      {/* Base bar */}
      <line x1="544" y1="184" x2="544" y2="232" stroke="#18181b" strokeWidth="3.2" strokeLinecap="round" />
      {/* Collector lead */}
      <line x1="544" y1="196" x2="574" y2="174" stroke="#18181b" strokeWidth="2.4" strokeLinecap="round" />
      {/* Emitter lead + outward arrow */}
      <line x1="544" y1="220" x2="574" y2="242" stroke="#18181b" strokeWidth="2.4" strokeLinecap="round" />
      <polygon points="574,242 560,238 567,229" fill="#18181b" />
      {/* Q1 terminal letters */}
      <text x="506" y="232" fontSize="12.5" fontWeight="700" fill="#18181b" fontFamily={fontStack}>
        B
      </text>
      <text x="600" y="182" fontSize="12.5" fontWeight="700" fill="#18181b" fontFamily={fontStack}>
        C
      </text>
      <text x="600" y="246" fontSize="12.5" fontWeight="700" fill="#18181b" fontFamily={fontStack}>
        E
      </text>
      {/* Emitter to ground symbol */}
      <line x1="574" y1="242" x2="574" y2="269" stroke="#18181b" strokeWidth="2.4" />
      <line x1="556" y1="269" x2="592" y2="269" stroke="#18181b" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="562" y1="276" x2="586" y2="276" stroke="#18181b" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="568" y1="283" x2="580" y2="283" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
      <text
        x="574"
        y="304"
        textAnchor="middle"
        fontSize="13.5"
        fontWeight="700"
        fill="#18181b"
        fontFamily={fontStack}
      >
        Q1 2N2222 (NPN)
      </text>

      {/* ESP8266 Module Box */}
      <rect
        x="38"
        y="96"
        width="236"
        height="350"
        rx="4"
        fill="#f4f4f5"
        stroke="#18181b"
        strokeWidth="2.6"
      />
      <text
        x="156"
        y="138"
        textAnchor="middle"
        fontSize="22"
        fontWeight="700"
        fill="#09090b"
        fontFamily={fontStack}
      >
        ESP8266
      </text>
      <text
        x="156"
        y="162"
        textAnchor="middle"
        fontSize="13"
        fontWeight="500"
        fill="#52525b"
        fontFamily={fontStack}
      >
        {boardSubtitle}
      </text>

      {/* TX Wire + R1 resistor */}
      <line x1="274" y1="208" x2="356" y2="208" stroke={hasConflict ? '#d97706' : '#18181b'} strokeWidth="2.4" />
      <path
        d="M356 208 L366 208 L371 196 L379 220 L387 196 L395 220 L403 196 L411 220 L416 208 L426 208"
        fill="none"
        stroke={hasConflict ? '#d97706' : '#18181b'}
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <line x1="426" y1="208" x2="544" y2="208" stroke={hasConflict ? '#d97706' : '#18181b'} strokeWidth="2.4" />
      <text
        x="391"
        y="186"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fill="#18181b"
        fontFamily={fontStack}
      >
        R1 220 Ω
      </text>

      {/* ESP8266 Pin Labels & Connection Dots */}
      {/* Dynamic TX pin */}
      <rect
        x="76"
        y="194"
        width="184"
        height="28"
        rx="6"
        fill={hasConflict ? '#fef3c7' : '#fff7ed'}
        stroke={hasConflict ? '#f59e0b' : '#fdba74'}
        strokeWidth="1.2"
      />
      <text
        x="252"
        y="212.5"
        textAnchor="end"
        fontSize={compact ? '12.5' : '13'}
        fontWeight="700"
        fill={hasConflict ? '#92400e' : '#c2410c'}
        fontFamily={monoStack}
      >
        {txLabel}
      </text>
      <circle cx="274" cy="208" r="4.8" fill={hasConflict ? '#d97706' : '#ea580c'} />

      {/* Dynamic RX pin */}
      <rect
        x="76"
        y="314"
        width="184"
        height="28"
        rx="6"
        fill={hasConflict ? '#fef3c7' : '#eff6ff'}
        stroke={hasConflict ? '#f59e0b' : '#93c5fd'}
        strokeWidth="1.2"
      />
      <text
        x="252"
        y="332.5"
        textAnchor="end"
        fontSize={compact ? '12.5' : '13'}
        fontWeight="700"
        fill={hasConflict ? '#92400e' : '#1d4ed8'}
        fontFamily={monoStack}
      >
        {rxLabel}
      </text>
      <circle cx="274" cy="328" r="4.8" fill={hasConflict ? '#d97706' : '#2563eb'} />

      {/* 3V3 pin */}
      <text
        x="252"
        y="381"
        textAnchor="end"
        fontSize="13.5"
        fontWeight="600"
        fill="#3f3f46"
        fontFamily={monoStack}
      >
        3V3
      </text>
      <circle cx="274" cy="376" r="4.5" fill="#18181b" />

      {/* GND pin */}
      <text
        x="252"
        y="422"
        textAnchor="end"
        fontSize="13.5"
        fontWeight="600"
        fill="#3f3f46"
        fontFamily={monoStack}
      >
        GND
      </text>
      <circle cx="274" cy="417" r="4.5" fill="#18181b" />

      {/* Horizontal wires to TSOP4838 */}
      <line x1="274" y1="328" x2="684" y2="328" stroke={hasConflict ? '#d97706' : '#18181b'} strokeWidth="2.4" />
      <line x1="274" y1="376" x2="684" y2="376" stroke="#18181b" strokeWidth="2.4" />
      <line x1="274" y1="417" x2="684" y2="417" stroke="#18181b" strokeWidth="2.4" />

      {/* Decoupling capacitor C1 (100 nF) between 3V3 and GND */}
      <circle cx="644" cy="376" r="4" fill="#18181b" />
      <line x1="644" y1="376" x2="644" y2="392" stroke="#18181b" strokeWidth="2.3" />
      <line x1="630" y1="392" x2="658" y2="392" stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="630" y1="401" x2="658" y2="401" stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="644" y1="401" x2="644" y2="417" stroke="#18181b" strokeWidth="2.3" />
      <circle cx="644" cy="417" r="4" fill="#18181b" />
      <text
        x="634"
        y="444"
        textAnchor="end"
        fontSize="13"
        fontWeight="600"
        fill="#27272a"
        fontFamily={fontStack}
      >
        C1 100 nF
      </text>

      {/* TSOP4838 Receiver Box */}
      <rect
        x="684"
        y="290"
        width="212"
        height="156"
        rx="4"
        fill="#eff6ff"
        stroke="#2563eb"
        strokeWidth="2.6"
      />
      <text
        x="798"
        y="354"
        textAnchor="middle"
        fontSize="20"
        fontWeight="700"
        fill="#0f172a"
        fontFamily={fontStack}
      >
        TSOP4838
      </text>
      <text
        x="798"
        y="379"
        textAnchor="middle"
        fontSize="13"
        fontWeight="500"
        fill="#475569"
        fontFamily={fontStack}
      >
        {t('fw.svg.rxSubtitle', { khz })}
      </text>
      {/* TSOP pins */}
      <circle cx="684" cy="328" r="4.5" fill={hasConflict ? '#d97706' : '#2563eb'} />
      <text x="696" y="333" fontSize="12.5" fontWeight="700" fill="#18181b" fontFamily={fontStack}>
        OUT
      </text>
      <circle cx="684" cy="376" r="4.5" fill="#18181b" />
      <text x="696" y="381" fontSize="12.5" fontWeight="700" fill="#18181b" fontFamily={fontStack}>
        VCC
      </text>
      <circle cx="684" cy="417" r="4.5" fill="#18181b" />
      <text x="696" y="422" fontSize="12.5" fontWeight="700" fill="#18181b" fontFamily={fontStack}>
        GND
      </text>

      {/* Footer notes (100% localized + dynamic pins) */}
      <text
        x="460"
        y="486"
        textAnchor="middle"
        fontSize="11.5"
        fill="#52525b"
        fontFamily={fontStack}
      >
        {t('fw.svg.foot1')}
      </text>
      <text
        x="460"
        y="512"
        textAnchor="middle"
        fontSize="11.5"
        fill="#52525b"
        fontFamily={fontStack}
      >
        {t('fw.svg.foot2', { tx: txLabel, rx: rxLabel })}
      </text>
    </svg>
  );
}
