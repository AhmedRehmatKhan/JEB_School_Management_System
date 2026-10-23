import type { SVGProps } from 'react';
import { cn } from '@/lib/cn';

export type SceneVariant = 'campus' | 'study' | 'uniform' | 'ledger';
export type SceneAudience = 'boys' | 'girls' | 'both';

function sceneLabel(variant: SceneVariant, audience: SceneAudience): string {
  const pupils = audience === 'girls' ? 'girls' : audience === 'both' ? 'boys and girls' : 'boys';

  if (variant === 'ledger') return 'Illustration of a school ledger, calculator, and fees desk';
  if (variant === 'uniform') return `Illustration of the JEB ${pupils} campus uniform`;
  if (variant === 'study')
    return `Illustration of a ${pupils} classroom with a teacher and students`;
  return `Illustration of ${pupils} in JEB uniform outside the school campus`;
}

export function SchoolScene({
  variant,
  className,
  audience = 'boys',
  ...props
}: { variant: SceneVariant; audience?: SceneAudience } & SVGProps<SVGSVGElement>) {
  const label = sceneLabel(variant, audience);

  return (
    <svg
      viewBox="0 0 640 480"
      role="img"
      aria-label={label}
      className={cn('h-auto w-full', className)}
      {...props}
    >
      <title>{label}</title>
      {variant === 'campus' ? <CampusArt audience={audience} /> : null}
      {variant === 'study' ? <StudyArt audience={audience} /> : null}
      {variant === 'uniform' ? (
        audience === 'girls' ? (
          <GirlsUniformArt />
        ) : audience === 'both' ? (
          <CampusArt audience="both" />
        ) : (
          <UniformArt />
        )
      ) : null}
      {variant === 'ledger' ? <LedgerArt /> : null}
    </svg>
  );
}

function Crest({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect width="15" height="17" rx="3" fill="var(--color-paper-50)" />
      <path d="M3 8.5 7.5 5.5 12 8.5 7.5 11.5Z" fill="var(--color-royal-700)" />
      <path
        d="M3.5 10.5 7.5 13.5 11.5 10.5"
        stroke="var(--color-royal-700)"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="12.2" cy="4" r="2.2" fill="var(--color-brand-green-500)" />
    </g>
  );
}

function UniformBoy({
  x,
  y,
  scale = 1,
  skin = 'var(--color-skin-light)',
  hair = 'var(--color-hair-dark)',
  raisedArm = false,
}: {
  x: number;
  y: number;
  scale?: number;
  skin?: string;
  hair?: string;
  raisedArm?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="50" cy="213" rx="32" ry="6" fill="var(--color-royal-950)" opacity=".12" />
      <path d="M35 130 h30 l-2 67h-14l-1-44-2 44H37Z" fill="var(--color-uniform-brown)" />
      <path d="M35 130 h30l-.5 9H35Z" fill="var(--color-uniform-brown-dark)" />
      <rect x="33" y="197" width="20" height="11" rx="5.5" fill="var(--color-shoe)" />
      <rect x="53" y="197" width="20" height="11" rx="5.5" fill="var(--color-shoe)" />

      <path d="M33 68Q50 60 67 68l6 70Q50 145 27 138Z" fill="var(--color-uniform-blue)" />
      <path d="M33 70q-14 12-11 35l12 4 5-22Z" fill="var(--color-uniform-blue-dark)" />
      {raisedArm ? (
        <path d="M67 70q22-6 26-29l10 4q-3 33-27 41Z" fill="var(--color-uniform-blue-dark)" />
      ) : (
        <path d="M67 70q14 12 11 35l-12 4-5-22Z" fill="var(--color-uniform-blue-dark)" />
      )}

      <path d="M25 104q-3 16 3 28l9-2q-4-12 1-24Z" fill={skin} />
      {raisedArm ? (
        <circle cx="98" cy="44" r="6" fill={skin} />
      ) : (
        <path d="M75 104q3 16-3 28l-9-2q4-12-1-24Z" fill={skin} />
      )}
      <circle cx="31" cy="136" r="6" fill={skin} />
      {raisedArm ? null : <circle cx="69" cy="136" r="6" fill={skin} />}

      <rect x="44" y="50" width="12" height="18" rx="4" fill={skin} />
      <circle cx="29" cy="38" r="4" fill={skin} />
      <circle cx="71" cy="38" r="4" fill={skin} />
      <circle cx="50" cy="36" r="21" fill={skin} />
      <path d="M28 36Q27 12 50 12Q73 12 72 36Q68 22 51 22Q34 22 28 36Z" fill={hair} />
      <circle cx="43" cy="38" r="1.8" fill="var(--color-royal-950)" />
      <circle cx="57" cy="38" r="1.8" fill="var(--color-royal-950)" />
      <path
        d="M46 45q4 3.5 8 0"
        stroke="var(--color-royal-950)"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />

      <path d="m43 62 7 9 7-9-3-2-4 5-4-5Z" fill="var(--color-paper-50)" />
      <path d="m50 71 3 4-3 4-3-4Z" fill="var(--color-royal-700)" />
      <rect x="31" y="80" width="15" height="17" rx="2" fill="var(--color-uniform-blue-dark)" />
      <Crest x={31.5} y={80.5} scale={0.8} />
    </g>
  );
}

function UniformGirl({
  x,
  y,
  scale = 1,
  skin = 'var(--color-skin-light)',
  hair = 'var(--color-hair-dark)',
  raisedArm = false,
}: {
  x: number;
  y: number;
  scale?: number;
  skin?: string;
  hair?: string;
  raisedArm?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="50" cy="213" rx="32" ry="6" fill="var(--color-royal-950)" opacity=".12" />

      <path d="M37 138h11l-1 59h-9ZM53 138h11l-1 59h-9Z" fill="var(--color-uniform-white-dark)" />
      <rect x="35" y="197" width="20" height="11" rx="5.5" fill="var(--color-shoe)" />
      <rect x="54" y="197" width="20" height="11" rx="5.5" fill="var(--color-shoe)" />

      <path d="M34 68Q50 60 66 68l4 72Q50 149 30 141Z" fill="var(--color-uniform-white)" />
      <path d="M39 82Q50 76 61 82l5 60Q50 149 34 142Z" fill="var(--color-uniform-rose)" />
      <path
        d="M39 82q11-6 22 0l1 12q-12-5-24 0Z"
        fill="var(--color-uniform-rose-dark)"
        opacity=".8"
      />
      <path d="M34 70q-14 12-11 35l12 4 5-22Z" fill="var(--color-uniform-white)" />
      {raisedArm ? (
        <path d="M66 70q22-6 26-29l10 4q-3 33-27 41Z" fill="var(--color-uniform-rose)" />
      ) : (
        <path d="M66 70q14 12 11 35l-12 4-5-22Z" fill="var(--color-uniform-rose)" />
      )}

      <path d="M25 104q-3 16 3 28l9-2q-4-12 1-24Z" fill={skin} />
      {raisedArm ? (
        <circle cx="98" cy="44" r="6" fill={skin} />
      ) : (
        <path d="M75 104q3 16-3 28l-9-2q4-12-1-24Z" fill={skin} />
      )}
      <circle cx="31" cy="136" r="6" fill={skin} />
      {raisedArm ? null : <circle cx="69" cy="136" r="6" fill={skin} />}

      <rect x="44" y="50" width="12" height="18" rx="4" fill={skin} />
      <circle cx="29" cy="38" r="4" fill={skin} />
      <circle cx="71" cy="38" r="4" fill={skin} />
      <circle cx="50" cy="36" r="21" fill={skin} />
      <path
        d="M27 38Q24 8 50 8Q76 8 73 38L77 86H66Q69 52 61 25Q48 18 35 25Q29 50 31 86H23Z"
        fill={hair}
      />
      <circle cx="43" cy="38" r="1.8" fill="var(--color-royal-950)" />
      <circle cx="57" cy="38" r="1.8" fill="var(--color-royal-950)" />
      <path
        d="M46 45q4 3.5 8 0"
        stroke="var(--color-royal-950)"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />

      <path
        d="M31 35Q22 54 34 74l13-5q-8-16-3-31Z"
        fill="var(--color-uniform-white)"
        opacity=".92"
      />
      <path d="M69 35q9 19-3 39l-12-5q8-16 3-31Z" fill="var(--color-uniform-white)" opacity=".72" />

      <path d="m43 62 7 9 7-9-3-2-4 5-4-5Z" fill="var(--color-paper-50)" />
      <path d="m46 70 4 5 4-5-4-3Z" fill="var(--color-uniform-rose-dark)" />
      <rect x="59" y="87" width="12" height="14" rx="2" fill="var(--color-uniform-rose-dark)" />
      <Crest x={60} y={88} scale={0.72} />
    </g>
  );
}

function Tree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-5" y="38" width="10" height="66" rx="5" fill="var(--color-cocoa-600)" />
      <circle cx="0" cy="22" r="34" fill="var(--color-brand-green-500)" />
      <circle cx="-22" cy="44" r="22" fill="var(--color-brand-green-400)" />
      <circle cx="23" cy="42" r="24" fill="var(--color-brand-green-600)" />
      <circle cx="8" cy="12" r="18" fill="var(--color-brand-green-400)" />
    </g>
  );
}

function CampusArt({ audience = 'boys' }: { audience?: SceneAudience }) {
  return (
    <>
      <rect width="640" height="480" fill="var(--color-bright-50)" />
      <circle cx="532" cy="78" r="48" fill="var(--color-brass-300)" opacity=".75" />
      <g fill="var(--color-paper-50)">
        <rect x="74" y="74" width="84" height="20" rx="10" />
        <rect x="94" y="58" width="48" height="20" rx="10" />
        <rect x="454" y="146" width="58" height="16" rx="8" opacity=".8" />
      </g>
      <path d="M0 340Q128 292 262 330T640 318V480H0Z" fill="var(--color-bright-100)" />
      <path d="M0 388Q140 346 292 382T640 370V480H0Z" fill="var(--color-brand-green-300)" />
      <path d="M264 480q22-62 56-85 34 23 56 85Z" fill="var(--color-paper-200)" />
      <path d="M276 480q18-52 44-72 26 20 44 72Z" fill="var(--color-paper-50)" />

      <g>
        <rect x="171" y="184" width="298" height="202" rx="7" fill="var(--color-building)" />
        <path d="M150 188 320 104l170 84Z" fill="var(--color-royal-700)" />
        <path d="M320 104 490 188H320Z" fill="var(--color-royal-600)" />
        <rect x="154" y="184" width="332" height="10" rx="5" fill="var(--color-royal-800)" />
        <rect x="184" y="210" width="7" height="164" fill="var(--color-paper-200)" />
        <rect x="449" y="210" width="7" height="164" fill="var(--color-paper-200)" />

        <path d="M197 250v58h44v-58a22 22 0 0 0-44 0Z" fill="var(--color-bright-100)" />
        <path d="M205 250v58h28v-58a14 14 0 0 0-28 0Z" fill="var(--color-bright-200)" />
        <path d="M397 250v58h44v-58a22 22 0 0 0-44 0Z" fill="var(--color-bright-100)" />
        <path d="M405 250v58h28v-58a14 14 0 0 0-28 0Z" fill="var(--color-bright-200)" />

        <path d="M292 323v63h56v-63a28 28 0 0 0-56 0Z" fill="var(--color-royal-800)" />
        <path d="M303 323v63h34v-63a17 17 0 0 0-34 0Z" fill="var(--color-royal-600)" />
        <circle cx="330" cy="351" r="2.7" fill="var(--color-brass-300)" />

        <rect x="276" y="382" width="88" height="8" rx="4" fill="var(--color-paper-200)" />
        <rect x="264" y="390" width="112" height="8" rx="4" fill="var(--color-paper-200)" />
        <rect x="252" y="398" width="136" height="9" rx="4.5" fill="var(--color-paper-200)" />

        <circle cx="320" cy="164" r="19" fill="var(--color-paper-50)" />
        <path d="m312 166 8-6 8 6-8 6Z" fill="var(--color-royal-700)" />
        <path
          d="m312 169 8 6 8-6"
          stroke="var(--color-royal-700)"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="330" cy="158" r="3.5" fill="var(--color-brand-green-500)" />
      </g>

      <Tree x={128} y={300} scale={1.04} />
      <Tree x={515} y={310} scale={0.86} />

      <g>
        <path d="M522 168v-58" stroke="var(--color-royal-800)" strokeWidth="4" />
        <path d="M524 112h36l-9 13 9 13h-36Z" fill="var(--color-bright-500)" />
        <circle cx="524" cy="110" r="4" fill="var(--color-royal-800)" />
      </g>

      <g fill="var(--color-royal-700)" opacity=".35">
        <path d="M438 84q7-9 15 0 7-9 15 0-8 2-15 9-8-7-15-9Z" />
        <path d="M476 108q5-7 11 0 5-7 11 0-6 2-11 7-5-5-11-7Z" />
      </g>

      {audience === 'girls' ? (
        <>
          <UniformGirl x={64} y={252} scale={0.83} skin="var(--color-skin-medium)" />
          <UniformGirl
            x={452}
            y={238}
            scale={0.94}
            skin="var(--color-skin-light)"
            hair="var(--color-hair-brown)"
          />
          <UniformGirl
            x={248}
            y={222}
            scale={1.04}
            skin="var(--color-skin-deep)"
            hair="var(--color-hair-brown)"
          />
        </>
      ) : audience === 'both' ? (
        <>
          <UniformBoy x={64} y={252} scale={0.83} skin="var(--color-skin-medium)" />
          <UniformGirl
            x={248}
            y={222}
            scale={1.04}
            skin="var(--color-skin-deep)"
            hair="var(--color-hair-brown)"
          />
          <UniformGirl x={452} y={238} scale={0.94} skin="var(--color-skin-light)" />
        </>
      ) : (
        <>
          <UniformBoy x={64} y={252} scale={0.83} skin="var(--color-skin-medium)" />
          <UniformBoy x={452} y={238} scale={0.94} skin="var(--color-skin-light)" />
          <UniformBoy
            x={248}
            y={222}
            scale={1.04}
            skin="var(--color-skin-deep)"
            hair="var(--color-hair-brown)"
          />
        </>
      )}

      <g>
        <ellipse cx="557" cy="446" rx="24" ry="6" fill="var(--color-royal-950)" opacity=".12" />
        <circle cx="557" cy="426" r="18" fill="var(--color-paper-50)" />
        <path d="m557 412 10 7v14l-10 7-10-7v-14Z" fill="var(--color-royal-700)" />
        <path d="M551 420h12v3h-12Zm0 6h12v3h-12Z" fill="var(--color-paper-50)" />
      </g>
      <g>
        <rect x="100" y="434" width="56" height="8" rx="4" fill="var(--color-cocoa-600)" />
        <rect x="106" y="426" width="44" height="8" rx="4" fill="var(--color-brass-500)" />
        <rect x="98" y="442" width="62" height="8" rx="4" fill="var(--color-royal-600)" />
      </g>
    </>
  );
}

function StudyArt({ audience = 'boys' }: { audience?: SceneAudience }) {
  return (
    <>
      <rect width="640" height="480" fill="var(--color-paper-50)" />
      <rect y="342" width="640" height="138" fill="var(--color-brass-200)" />
      <rect y="342" width="640" height="8" fill="var(--color-brass-300)" />

      <g>
        <path d="M54 280V122a52 52 0 0 1 104 0v158Z" fill="var(--color-bright-100)" />
        <path d="M66 280V124a40 40 0 0 1 80 0v156Z" fill="var(--color-bright-50)" />
        <path d="M104 86v194" stroke="var(--color-royal-300)" strokeWidth="5" />
        <path d="M66 158h80" stroke="var(--color-royal-300)" strokeWidth="5" />
        <circle cx="132" cy="112" r="15" fill="var(--color-brass-300)" />
        <path d="M54 280h104" stroke="var(--color-paper-200)" strokeWidth="8" />
      </g>

      <g>
        <rect x="236" y="48" width="352" height="218" rx="10" fill="var(--color-cocoa-600)" />
        <rect x="245" y="57" width="334" height="200" rx="6" fill="var(--color-brand-green-800)" />
        <g stroke="var(--color-chalk)" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M285 104h78" />
          <path d="M285 122h52" />
          <path d="M285 140h64" opacity=".7" />
          <path d="M395 101h104" />
          <path d="M395 118h74" opacity=".7" />
          <path d="M415 172l24-40 24 40Z" />
          <circle cx="503" cy="155" r="24" />
          <path d="M477 201h42M498 180v42" />
          <path d="M286 196h66" opacity=".7" />
        </g>
        <rect x="320" y="266" width="170" height="7" rx="3.5" fill="var(--color-paper-200)" />
      </g>

      <g>
        <rect x="492" y="284" width="92" height="68" rx="7" fill="var(--color-building)" />
        <rect x="484" y="278" width="108" height="12" rx="6" fill="var(--color-brass-500)" />
        <rect x="510" y="352" width="8" height="48" fill="var(--color-cocoa-600)" />
        <rect x="558" y="352" width="8" height="48" fill="var(--color-cocoa-600)" />
        <rect x="518" y="292" width="22" height="33" rx="3" fill="var(--color-brand-green-600)" />
        <rect x="544" y="286" width="17" height="39" rx="3" fill="var(--color-royal-500)" />
      </g>

      {audience === 'boys' ? (
        <UniformBoy x={508} y={122} scale={0.96} skin="var(--color-skin-medium)" />
      ) : (
        <UniformGirl
          x={508}
          y={122}
          scale={0.96}
          skin="var(--color-skin-medium)"
          hair="var(--color-hair-brown)"
        />
      )}
      <g>
        <path
          d="M570 198 610 170"
          stroke="var(--color-cocoa-700)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>

      <g>
        <rect x="54" y="354" width="236" height="18" rx="6" fill="var(--color-brass-500)" />
        <rect x="66" y="372" width="12" height="74" rx="5" fill="var(--color-cocoa-700)" />
        <rect x="266" y="372" width="12" height="74" rx="5" fill="var(--color-cocoa-700)" />
        <rect x="116" y="322" width="112" height="30" rx="4" fill="var(--color-paper-50)" />
        <path
          d="M126 330h90M126 339h64"
          stroke="var(--color-slate-300)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="96" y="344" width="30" height="7" rx="3.5" fill="var(--color-brand-green-500)" />
        <circle cx="232" cy="340" r="9" fill="var(--color-bright-500)" />
      </g>
      {audience === 'girls' ? (
        <UniformGirl x={102} y={208} scale={0.78} skin="var(--color-skin-light)" />
      ) : (
        <UniformBoy x={102} y={208} scale={0.78} skin="var(--color-skin-light)" />
      )}
      <g>
        <path
          d="M170 312q16-5 26 5"
          stroke="var(--color-skin-light)"
          strokeWidth="9"
          strokeLinecap="round"
        />
      </g>

      <g>
        <rect x="332" y="354" width="236" height="18" rx="6" fill="var(--color-brass-500)" />
        <rect x="344" y="372" width="12" height="74" rx="5" fill="var(--color-cocoa-700)" />
        <rect x="544" y="372" width="12" height="74" rx="5" fill="var(--color-cocoa-700)" />
        <rect x="394" y="322" width="112" height="30" rx="4" fill="var(--color-paper-50)" />
        <path
          d="M404 330h90M404 339h60"
          stroke="var(--color-slate-300)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect x="372" y="344" width="30" height="7" rx="3.5" fill="var(--color-cocoa-500)" />
      </g>
      {audience === 'boys' ? (
        <UniformBoy
          x={380}
          y={208}
          scale={0.78}
          skin="var(--color-skin-deep)"
          hair="var(--color-hair-brown)"
          raisedArm
        />
      ) : (
        <UniformGirl
          x={380}
          y={208}
          scale={0.78}
          skin="var(--color-skin-deep)"
          hair="var(--color-hair-brown)"
          raisedArm
        />
      )}
      <g>
        <circle cx="474" cy="224" r="7" fill="var(--color-skin-deep)" />
        <path
          d="M470 230q9 3 15-1"
          stroke="var(--color-skin-deep)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>

      <g>
        <circle cx="201" cy="230" r="27" fill="var(--color-bright-500)" />
        <path
          d="M174 230h54M201 203c10 14 10 40 0 54M201 203c-10 14-10 40 0 54"
          stroke="var(--color-bright-200)"
          strokeWidth="3"
          fill="none"
        />
        <rect x="197" y="256" width="8" height="18" fill="var(--color-cocoa-600)" />
        <rect x="186" y="274" width="30" height="6" rx="3" fill="var(--color-cocoa-700)" />
      </g>
    </>
  );
}

function UniformArt() {
  return (
    <>
      <rect width="640" height="480" fill="var(--color-bright-50)" />
      <path d="M0 360Q150 320 320 356T640 344V480H0Z" fill="var(--color-bright-100)" />
      <circle cx="544" cy="86" r="42" fill="var(--color-brass-300)" opacity=".65" />

      <g transform="translate(44 78)">
        <path
          d="M112 44 168 16l56 28 48 70-44 30-18-34v138q-44 16-88 0V110l-18 34-44-30Z"
          fill="var(--color-uniform-blue)"
        />
        <path d="M112 44 168 16l-12 38-44 28Z" fill="var(--color-uniform-blue-dark)" />
        <path d="M224 44 168 16l12 38 44 28Z" fill="var(--color-uniform-blue-dark)" />
        <path d="m150 50 18 24 18-24-8-6-10 13-10-13Z" fill="var(--color-paper-50)" />
        <path d="m168 74 7 9-7 12-7-12Z" fill="var(--color-royal-700)" />
        <path d="M168 85v168" stroke="var(--color-uniform-blue-dark)" strokeWidth="3" />
        <circle cx="168" cy="128" r="2.7" fill="var(--color-paper-50)" />
        <circle cx="168" cy="162" r="2.7" fill="var(--color-paper-50)" />
        <circle cx="168" cy="196" r="2.7" fill="var(--color-paper-50)" />
        <rect x="96" y="90" width="24" height="28" rx="3" fill="var(--color-uniform-blue-dark)" />
        <Crest x={97} y={91} scale={1.35} />
        <path
          d="M130 210h76"
          stroke="var(--color-uniform-blue-dark)"
          strokeWidth="2"
          opacity=".5"
        />
      </g>

      <g transform="translate(354 114)">
        <path d="M0 36q44-16 86 0l-5 58-32 4-5-24-6 24-33-4Z" fill="var(--color-uniform-brown)" />
        <path d="M0 36q44-16 86 0l-2 13Q42 36 2 49Z" fill="var(--color-uniform-brown-dark)" />
        <path d="M14 49q29-11 58 0l-3 150-20 1-6-98-6 98-20-1Z" fill="var(--color-uniform-brown)" />
        <path d="M14 55q29-9 58 0" stroke="var(--color-brass-300)" strokeWidth="3" fill="none" />
        <rect x="22" y="44" width="6" height="13" rx="2" fill="var(--color-uniform-brown-dark)" />
        <rect x="58" y="44" width="6" height="13" rx="2" fill="var(--color-uniform-brown-dark)" />
        <path
          d="M43 64v132"
          stroke="var(--color-uniform-brown-dark)"
          strokeWidth="2"
          opacity=".65"
        />
      </g>

      <g transform="translate(468 360)">
        <path d="M0 16q0-10 10-10h36q12 0 16 9l16 29H34L14 22Z" fill="var(--color-shoe)" />
        <path d="M8 15h38l12 12H2Z" fill="var(--color-royal-700)" opacity=".4" />
        <path d="M58 45h14" stroke="var(--color-cocoa-700)" strokeWidth="3" />
      </g>
      <g transform="translate(392 366) rotate(8)">
        <path d="M0 16q0-10 10-10h36q12 0 16 9l16 29H34L14 22Z" fill="var(--color-shoe)" />
        <path d="M8 15h38l12 12H2Z" fill="var(--color-royal-700)" opacity=".4" />
      </g>

      <g transform="translate(62 384)">
        <rect x="0" y="22" width="94" height="12" rx="3" fill="var(--color-brand-green-600)" />
        <rect x="6" y="10" width="82" height="12" rx="3" fill="var(--color-royal-600)" />
        <rect x="-2" y="34" width="102" height="12" rx="3" fill="var(--color-brass-500)" />
        <path
          d="M8 25h78M14 13h66M6 37h86"
          stroke="var(--color-paper-50)"
          strokeWidth="2"
          opacity=".7"
        />
      </g>
      <g transform="translate(276 388) rotate(-6)">
        <rect width="86" height="12" rx="3" fill="var(--color-paper-50)" />
        <path d="M8 6h70" stroke="var(--color-slate-300)" strokeWidth="2" />
      </g>
    </>
  );
}

function GirlsUniformArt() {
  return (
    <>
      <rect width="640" height="480" fill="var(--color-bright-50)" />
      <path d="M0 360Q150 320 320 356T640 344V480H0Z" fill="var(--color-bright-100)" />
      <circle cx="544" cy="86" r="42" fill="var(--color-brass-300)" opacity=".65" />

      <g transform="translate(62 72)">
        <path
          d="M112 40 168 12l56 28 46 68-42 30-18-32v142q-42 15-84 0V106l-18 32-42-30Z"
          fill="var(--color-uniform-white)"
        />
        <path d="M118 84q50-24 100 0l10 118q-60 24-120 0Z" fill="var(--color-uniform-rose)" />
        <path d="M118 84q50-20 100 0l3 25q-53-18-106 0Z" fill="var(--color-uniform-rose-dark)" />
        <path
          d="M112 40 168 12l-12 38-44 28ZM224 40 168 12l12 38 44 28Z"
          fill="var(--color-paper-200)"
        />
        <path d="m150 46 18 24 18-24-8-6-10 13-10-13Z" fill="var(--color-paper-50)" />
        <path d="m160 68 8 11 8-11-8-6Z" fill="var(--color-uniform-rose-dark)" />
        <path
          d="M168 84v118"
          stroke="var(--color-uniform-rose-dark)"
          strokeWidth="2.5"
          opacity=".75"
        />
        <circle cx="168" cy="126" r="2.7" fill="var(--color-paper-50)" />
        <circle cx="168" cy="160" r="2.7" fill="var(--color-paper-50)" />
        <circle cx="168" cy="194" r="2.7" fill="var(--color-paper-50)" />
        <path
          d="M116 40Q92 78 112 132l18-7q-15-43 2-76Z"
          fill="var(--color-uniform-white)"
          opacity=".96"
        />
        <path
          d="M220 40q24 38 4 92l-18-7q15-43-2-76Z"
          fill="var(--color-uniform-white)"
          opacity=".78"
        />
        <rect x="92" y="88" width="24" height="28" rx="3" fill="var(--color-uniform-rose-dark)" />
        <Crest x={93} y={89} scale={1.35} />
      </g>

      <g transform="translate(374 104)">
        <path d="M0 38q44-16 86 0l-6 64-32 4-5-26-6 26-33-4Z" fill="var(--color-uniform-white)" />
        <path d="M14 54q29-11 58 0l-3 148-20 1-6-92-6 92-20-1Z" fill="var(--color-uniform-white)" />
        <path d="M6 38q38-14 74 0l-2 14Q42 40 8 53Z" fill="var(--color-uniform-rose)" />
        <path
          d="M43 66v128"
          stroke="var(--color-uniform-white-dark)"
          strokeWidth="2"
          opacity=".85"
        />
        <path
          d="M18 48q25-8 50 0"
          stroke="var(--color-uniform-rose-dark)"
          strokeWidth="3"
          fill="none"
        />
      </g>

      <g transform="translate(472 356)">
        <path d="M0 16q0-10 10-10h36q12 0 16 9l16 29H34L14 22Z" fill="var(--color-shoe)" />
        <path d="M8 15h38l12 12H2Z" fill="var(--color-uniform-rose-dark)" opacity=".45" />
        <path d="M58 45h14" stroke="var(--color-cocoa-700)" strokeWidth="3" />
      </g>
      <g transform="translate(396 362) rotate(8)">
        <path d="M0 16q0-10 10-10h36q12 0 16 9l16 29H34L14 22Z" fill="var(--color-shoe)" />
        <path d="M8 15h38l12 12H2Z" fill="var(--color-uniform-rose-dark)" opacity=".45" />
      </g>

      <g transform="translate(62 384)">
        <rect x="0" y="22" width="94" height="12" rx="3" fill="var(--color-brand-green-600)" />
        <rect x="6" y="10" width="82" height="12" rx="3" fill="var(--color-uniform-rose)" />
        <rect x="-2" y="34" width="102" height="12" rx="3" fill="var(--color-uniform-white-dark)" />
        <path
          d="M8 25h78M14 13h66M6 37h86"
          stroke="var(--color-paper-50)"
          strokeWidth="2"
          opacity=".8"
        />
      </g>
      <g transform="translate(276 388) rotate(-6)">
        <rect width="86" height="12" rx="3" fill="var(--color-paper-50)" />
        <path d="M8 6h70" stroke="var(--color-slate-300)" strokeWidth="2" />
      </g>
      <g transform="translate(492 206) rotate(7)">
        <rect width="46" height="62" rx="5" fill="var(--color-paper-50)" />
        <path
          d="M9 15h28M9 24h22M9 33h28M9 42h18"
          stroke="var(--color-slate-300)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="29" cy="52" r="5" fill="var(--color-uniform-rose)" />
      </g>
    </>
  );
}

function LedgerArt() {
  return (
    <>
      <rect width="640" height="480" fill="var(--color-bright-50)" />
      <rect y="332" width="640" height="148" fill="var(--color-brass-200)" />
      <rect y="332" width="640" height="7" fill="var(--color-brass-300)" />

      <g transform="translate(110 90) rotate(-4)">
        <rect x="0" y="0" width="420" height="270" rx="12" fill="var(--color-cocoa-600)" />
        <rect x="14" y="13" width="392" height="244" rx="6" fill="var(--color-paper-50)" />
        <path d="M210 13v244" stroke="var(--color-brass-300)" strokeWidth="3" />
        <g stroke="var(--color-slate-300)" strokeWidth="2" opacity=".75">
          <path d="M36 54h148M36 78h148M36 102h148M36 126h148M36 150h148M36 174h148M36 198h148M36 222h148" />
          <path d="M232 54h148M232 78h148M232 102h148M232 126h148M232 150h148M232 174h148" />
        </g>
        <g fill="var(--color-brand-green-500)">
          <circle cx="52" cy="66" r="5" />
          <circle cx="52" cy="90" r="5" />
          <circle cx="52" cy="114" r="5" />
        </g>
        <g fill="var(--color-bright-500)">
          <circle cx="252" cy="66" r="5" />
          <circle cx="252" cy="90" r="5" />
          <circle cx="252" cy="114" r="5" />
        </g>
        <rect x="36" y="28" width="74" height="10" rx="5" fill="var(--color-royal-600)" />
        <rect x="232" y="28" width="88" height="10" rx="5" fill="var(--color-royal-600)" />
        <rect x="300" y="198" width="76" height="32" rx="5" fill="var(--color-brand-green-100)" />
        <path
          d="m316 214 8 8 16-18"
          stroke="var(--color-brand-green-700)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(168 174) rotate(-12)">
          <rect x="0" y="0" width="28" height="36" rx="4" fill="var(--color-bright-100)" />
          <Crest x={6} y={8} scale={1.05} />
        </g>
      </g>

      <g transform="translate(40 300)">
        <rect x="0" y="0" width="112" height="150" rx="12" fill="var(--color-royal-800)" />
        <rect x="12" y="14" width="88" height="34" rx="5" fill="var(--color-chalk)" />
        <rect x="12" y="58" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="38" y="58" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="64" y="58" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="12" y="80" width="18" height="14" rx="3" fill="var(--color-bright-400)" />
        <rect x="38" y="80" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="64" y="80" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="12" y="102" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="38" y="102" width="18" height="14" rx="3" fill="var(--color-paper-50)" />
        <rect x="64" y="102" width="18" height="14" rx="3" fill="var(--color-brand-green-400)" />
      </g>

      <g transform="translate(470 340)">
        <ellipse cx="54" cy="119" rx="62" ry="10" fill="var(--color-royal-950)" opacity=".1" />
        <ellipse cx="54" cy="105" rx="52" ry="16" fill="var(--color-brass-500)" />
        <ellipse cx="54" cy="95" rx="52" ry="16" fill="var(--color-brass-400)" />
        <ellipse cx="54" cy="84" rx="52" ry="16" fill="var(--color-brass-300)" />
        <ellipse cx="54" cy="73" rx="52" ry="16" fill="var(--color-brass-200)" />
        <path
          d="M24 72h60M24 84h60M24 96h60"
          stroke="var(--color-brass-600)"
          strokeWidth="2"
          opacity=".45"
        />
      </g>

      <g transform="translate(486 122) rotate(18)">
        <rect x="0" y="0" width="22" height="150" rx="6" fill="var(--color-bright-500)" />
        <path d="M0 0h22l-11 22Z" fill="var(--color-paper-50)" />
        <path d="m7 8 4 5 5-6" stroke="var(--color-royal-700)" strokeWidth="2" fill="none" />
      </g>

      <g transform="translate(554 220) rotate(7)">
        <rect width="58" height="74" rx="5" fill="var(--color-paper-50)" />
        <path
          d="M10 18h38M10 28h30M10 38h38M10 48h24"
          stroke="var(--color-slate-300)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M10 62h22"
          stroke="var(--color-brand-green-500)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>

      <g transform="translate(70 64)">
        <path d="M0 30q20-28 42 0v38H0Z" fill="var(--color-brand-green-500)" />
        <path d="M42 30q20-28 42 0v38H42Z" fill="var(--color-brand-green-600)" />
        <rect x="10" y="66" width="64" height="8" rx="4" fill="var(--color-cocoa-600)" />
      </g>
    </>
  );
}
