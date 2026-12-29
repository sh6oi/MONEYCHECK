import { DenominationSpec, DenominationEdition } from '../data/iqdReference';

interface BanknoteDiagramProps {
  spec: DenominationSpec;
  edition: DenominationEdition;
  compact?: boolean;
  showLabels?: boolean;
}

export function BanknoteDiagram({
  spec,
  edition,
  compact = false,
  showLabels = true,
}: BanknoteDiagramProps) {
  // True proportional SVG viewBox based on millimeter dimensions (scaled x2)
  const avgW = (spec.dimensionsMm.widthMin + spec.dimensionsMm.widthMax) / 2;
  const avgH = (spec.dimensionsMm.heightMin + spec.dimensionsMm.heightMax) / 2;
  const vbW = Math.round(avgW * 2);
  const vbH = Math.round(avgH * 2);
  const hl = spec.diagramHighlights;

  const tactileItems = Array.from({ length: edition.hasTactileMarks ? edition.tactileCount : 0 });

  return (
    <div className="w-full" dir="ltr">
      <div
        className={`relative mx-auto overflow-hidden rounded-xl border border-black/15 ${
          compact ? 'max-w-[260px]' : 'max-w-full'
        }`}
        style={{
          aspectRatio: `${avgW} / ${avgH}`,
          backgroundColor: spec.palette.bgLight,
        }}
      >
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="h-full w-full select-none"
          role="img"
          aria-label={`مخطط توضيحي لفئة ${spec.titleAr} - ${edition.label}`}
        >
          {/* Base geometric security frame */}
          <rect
            x="0"
            y="0"
            width={vbW}
            height={vbH}
            fill={spec.palette.bgLight}
          />
          <rect
            x="6"
            y="6"
            width={vbW - 12}
            height={vbH - 12}
            rx="6"
            fill="none"
            stroke={spec.palette.primary}
            strokeWidth="2.5"
            strokeOpacity="0.4"
          />
          <rect
            x="11"
            y="11"
            width={vbW - 22}
            height={vbH - 22}
            rx="4"
            fill={spec.palette.secondary}
            fillOpacity="0.16"
            stroke={spec.palette.accent}
            strokeWidth="1"
            strokeOpacity="0.25"
            strokeDasharray="4 2"
          />

          {/* Decorative diagonal guilloche hint lines */}
          <path
            d={`M ${vbW * 0.28} ${vbH * 0.85} Q ${vbW * 0.5} ${vbH * 0.2} ${vbW * 0.72} ${vbH * 0.85}`}
            fill="none"
            stroke={spec.palette.primary}
            strokeWidth="1.4"
            strokeOpacity="0.2"
          />
          <path
            d={`M ${vbW * 0.22} ${vbH * 0.75} Q ${vbW * 0.5} ${vbH * 0.05} ${vbW * 0.78} ${vbH * 0.75}`}
            fill="none"
            stroke={spec.palette.accent}
            strokeWidth="1"
            strokeOpacity="0.18"
          />

          {/* Watermark Zone (right side) */}
          <rect
            x={(hl.watermarkBox.x / 100) * vbW}
            y={(hl.watermarkBox.y / 100) * vbH}
            width={(hl.watermarkBox.w / 100) * vbW}
            height={(hl.watermarkBox.h / 100) * vbH}
            rx="6"
            fill="#FFFFFF"
            fillOpacity="0.72"
            stroke={spec.palette.primary}
            strokeWidth="1.3"
            strokeDasharray="3 2"
          />
          {/* Stylized horse head watermark silhouette */}
          <path
            d={`M ${(hl.watermarkBox.x + hl.watermarkBox.w * 0.55) * vbW / 100} ${(hl.watermarkBox.y + hl.watermarkBox.h * 0.24) * vbH / 100}
               c 6 4 8 12 4 20 c -4 8 -14 14 -16 24 l 14 0 c 6 -8 14 -16 14 -28 c 0 -10 -7 -16 -16 -16 z`}
            fill={spec.palette.primary}
            fillOpacity="0.22"
          />
          {spec.value === '50000' && (
            <text
              x={((hl.watermarkBox.x + hl.watermarkBox.w / 2) / 100) * vbW}
              y={((hl.watermarkBox.y + hl.watermarkBox.h * 0.85) / 100) * vbH}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill={spec.palette.accent}
              fillOpacity="0.65"
            >
              50000
            </text>
          )}

          {/* Security Thread / RollingStar */}
          <rect
            x={(hl.threadX / 100) * vbW - (edition.hasRollingStar ? 5 : 2)}
            y="8"
            width={edition.hasRollingStar ? 10 : 4}
            height={vbH - 16}
            fill={edition.hasRollingStar ? spec.palette.accent : spec.palette.primary}
            fillOpacity={edition.hasRollingStar ? 0.65 : 0.42}
          />
          {edition.hasRollingStar && (
            <>
              <rect
                x={(hl.threadX / 100) * vbW - 5}
                y={vbH * 0.22}
                width="10"
                height="14"
                fill="#F5C400"
                fillOpacity="0.7"
              />
              <rect
                x={(hl.threadX / 100) * vbW - 5}
                y={vbH * 0.56}
                width="10"
                height="14"
                fill="#F5C400"
                fillOpacity="0.7"
              />
            </>
          )}

          {/* Clear Window */}
          {edition.hasClearWindow && hl.windowBox && (
            <rect
              x={(hl.windowBox.x / 100) * vbW}
              y={(hl.windowBox.y / 100) * vbH}
              width={(hl.windowBox.w / 100) * vbW}
              height={(hl.windowBox.h / 100) * vbH}
              rx="4"
              fill="#FFFFFF"
              fillOpacity="0.88"
              stroke="#111111"
              strokeWidth="1.2"
              strokeOpacity="0.4"
            />
          )}

          {/* SPARK Optical Ink Zone */}
          {edition.hasSpark && hl.sparkBox && (
            <g>
              <rect
                x={(hl.sparkBox.x / 100) * vbW}
                y={(hl.sparkBox.y / 100) * vbH}
                width={(hl.sparkBox.w / 100) * vbW}
                height={(hl.sparkBox.h / 100) * vbH}
                rx="5"
                fill={spec.palette.primary}
                fillOpacity="0.82"
                stroke="#F5C400"
                strokeWidth="1.6"
              />
              <text
                x={((hl.sparkBox.x + hl.sparkBox.w / 2) / 100) * vbW}
                y={((hl.sparkBox.y + hl.sparkBox.h / 2) / 100) * vbH + 3}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fill="#FFFFFF"
              >
                SPARK
              </text>
            </g>
          )}

          {/* See-Through Register (50,000 Assyrian palm) */}
          {edition.hasSeeThroughRegister && hl.registerBox && (
            <rect
              x={(hl.registerBox.x / 100) * vbW}
              y={(hl.registerBox.y / 100) * vbH}
              width={(hl.registerBox.w / 100) * vbW}
              height={(hl.registerBox.h / 100) * vbH}
              rx="3"
              fill="#F5C400"
              fillOpacity="0.32"
              stroke={spec.palette.accent}
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
          )}

          {/* Tactile raised bars / circles on left edge */}
          {edition.hasTactileMarks &&
            tactileItems.map((_, idx) => {
              const startY = vbH * 0.42 + idx * 12;
              if (edition.tactileShape === 'circle') {
                return (
                  <circle
                    key={idx}
                    cx={19}
                    cy={vbH * 0.56 + idx * 12}
                    r="4"
                    fill={spec.palette.accent}
                  />
                );
              }
              return (
                <rect
                  key={idx}
                  x={12}
                  y={startY}
                  width="12"
                  height="4.5"
                  rx="2"
                  fill={spec.palette.accent}
                />
              );
            })}

          {/* Value Numerals */}
          <text
            x={vbW - 22}
            y={28}
            textAnchor="end"
            fontSize={compact ? '18' : '22'}
            fontWeight="800"
            fill={spec.palette.accent}
          >
            {Number(spec.value).toLocaleString('en-US')}
          </text>
          <text
            x={22}
            y={vbH - 18}
            textAnchor="start"
            fontSize={compact ? '13' : '15'}
            fontWeight="700"
            fill={spec.palette.accent}
            fillOpacity="0.78"
          >
            IQD
          </text>
          {/* Arabic Central Bank label */}
          <text
            x={vbW * 0.56}
            y={25}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill={spec.palette.accent}
            fillOpacity="0.8"
          >
            البنك المركزي العراقي
          </text>
        </svg>
      </div>

      {showLabels && (
        <div
          dir="rtl"
          className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#52524E]"
        >
          <span>{spec.dimensionsMm.label}</span>
          <span aria-hidden="true">·</span>
          <span>{edition.tactileLabel}</span>
          {edition.hasSpark && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#111111]">SPARK: {edition.sparkTransition}</span>
            </>
          )}
          {edition.hasClearWindow && (
            <>
              <span aria-hidden="true">·</span>
              <span>{edition.clearWindowMotif}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
