import { useEffect, useRef } from "react";
import { tracks, mod } from "./tracks";
import { sprite } from "./render";
import { colors, teams, tyres, presets, rubber } from "./cars";
import { cost } from "./economy";
import { drivers } from "./drivers";
import type { Save } from "./save";
import type { Race } from "./engine";
import { weather } from "./cars";
export function MapView({ id, r }: { id: number; r?: Race }) {
  const t = tracks[id];
  return (
    <svg className="map" viewBox={t.box}>
      <polyline
        points={t.path.map((p) => p.x + "," + p.y).join(" ") + " 500,0"}
        strokeLinejoin="round"
        fill="none"
        stroke="white"
        strokeWidth="32"
      />
      {[0, 1, 2].map((i) => {
        const p = t.at((i * t.length) / 3);
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={i ? 19 : 45}
            fill={i ? "#ddd" : "#ff3431"}
          />
        );
      })}
      {r &&
        [...r.cars, r.me].map((c, i) => {
          const p = t.at(mod(c.d, t.length));
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={c === r.me ? 62 : 36}
              stroke="#111"
              strokeWidth="12"
              fill={c === r.me ? "#ff332e" : "#ffde65"}
            />
          );
        })}
    </svg>
  );
}
function Preview({
  color,
  accent = "#fff",
}: {
  color: string;
  accent?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.clearRect(0, 0, 500, 240);
    g.save();
    g.translate(250, 120);
    g.scale(66, 66);
    sprite(g, color, accent);
    g.restore();
  }, [color, accent]);
  return (
    <canvas
      width="500"
      height="240"
      ref={ref}
      style={{ width: "100%", maxHeight: 145, objectFit: "contain" }}
    />
  );
}
export function Select({
  label,
  v,
  list,
  set,
}: {
  label: string;
  v: number;
  list: string[];
  set: (i: number) => void;
}) {
  return (
    <label>
      {label}
      <select value={v} onChange={(e) => set(+e.target.value)}>
        {list.map((s, i) => (
          <option value={i} key={i}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Range({
  label,
  v,
  min = 0,
  max = 100,
  set,
  hint,
}: {
  label: string;
  v: number;
  min?: number;
  max?: number;
  set: (i: number) => void;
  hint?: string;
}) {
  return (
    <div>
      <label>
        {label}
        <strong>{v}</strong>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        value={v}
        onChange={(e) => set(+e.target.value)}
      />
      <small>{hint}</small>
    </div>
  );
}
type Props = { s: Save; mode: number; update: (next: Save) => void };
export function Config({ s: snapshot, mode: m, update: commit }: Props) {
  const s = snapshot,
    u = (edit: (s: Save) => void) => {
      const next = structuredClone(snapshot);
      edit(next);
      commit(next);
    };
  const t = tracks[s.track],
    cup = m === 3 || m === 4;
  return (
    <div className="cols">
      <section>
        <MapView id={s.track} />
        <h2>{t.name}</h2>
        <p>
          {(t.length / 1000).toFixed(2)} km ·{" "}
          {["", "Fácil", "Media", "Difícil"][t.level]} · 3 sectores
        </p>
        <Preview
          color={m === 4 ? s.team.color : colors[s.car]}
          accent={m === 4 ? s.team.accent : undefined}
        />
      </section>
      <section>
        {!cup && (
          <Select
            label="Circuito"
            list={tracks.map((t) => t.name)}
            v={s.track}
            set={(i) => {
              u((s) => {
                s.track = i;
                s.grid = 0;
              });
            }}
          />
        )}
        {m !== 4 && !(m === 3 && s.cup.round > 0) && (
          <Select
            label="Escudería"
            v={s.car}
            list={teams}
            set={(i) => {
              u((s) => {
                s.car = i;
              });
            }}
          />
        )}
        <Select
          label="Clima"
          list={weather}
          v={s.weather}
          set={(i) => {
            u((s) => {
              s.weather = i;
            });
          }}
        />
        {m !== 1 && m !== 5 && (
          <Select
            label="Dificultad"
            list={["Novato", "Profesional", "Élite"]}
            v={s.ai}
            set={(i) => {
              u((s) => {
                s.ai = i;
              });
            }}
          />
        )}
        {(m === 0 || cup) && (
          <Range
            label="Vueltas"
            min={1}
            max={30}
            v={s.laps}
            set={(i) => {
              u((s) => {
                s.laps = i;
              });
            }}
          />
        )}
        {m === 0 && (
          <Range
            label="Rivales"
            min={1}
            max={19}
            v={s.rivals}
            set={(i) => {
              u((s) => {
                s.rivals = i;
              });
            }}
          />
        )}
        <p>
          {
            [
              "Salida " +
                (s.grid
                  ? "P" + Math.min(s.grid, s.rivals + 1)
                  : "en mitad de parrilla"),
              "Sesión libre · Vueltas ilimitadas",
              "3 vueltas · Define tu salida en carrera rápida",
              "Gran premio · 20 pilotos",
              "Objetivo top 10 · +2 M€",
              "Vueltas ilimitadas · Fantasma de tu récord",
            ][m]
          }
        </p>
      </section>
    </div>
  );
}
export function SetupView({ s: snapshot, update: commit }: Props) {
  const s = snapshot,
    u = (edit: (a: typeof s.setup) => void) => {
      const next = structuredClone(snapshot);
      edit(next.setup);
      commit(next);
    };
  const a = s.setup;
  const fields = [
    ["wing", "Carga aerodinámica", "Punta ↔ Agarre en curva"],
    [
      "bias",
      "Frenada delantera (%)",
      "Menos desgaste cerca de 55 ↔ Más potencia delante",
    ],
    [
      "spring",
      "Suspensión",
      "Agarre en mojado ↔ Respuesta rápida y más desgaste",
    ],
    ["gear", "Relaciones", "Aceleración ↔ Velocidad punta"],
    ["fuel", "Combustible (L)", "Menos peso ↔ Mayor autonomía"],
  ] as const;
  return (
    <>
      <div className="bar">
        {presets.map((p, i) => (
          <button
            key={i}
            onClick={() => {
              u((a) => Object.assign(a, p));
            }}
          >
            {["Equilibrio", "Velocidad", "Lluvia"][i]}
          </button>
        ))}
      </div>
      <div className="cols">
        <section>
          {fields.map(([k, label, hint]) => (
            <Range
              key={k}
              label={label}
              hint={hint}
              v={a[k]}
              min={k === "fuel" ? 3 : k === "bias" ? 40 : 0}
              max={k === "bias" ? 75 : 100}
              set={(i) => {
                u((a) => {
                  a[k] = i;
                });
              }}
            />
          ))}
        </section>
        <section>
          <Select
            label="Neumáticos"
            list={tyres}
            v={a.tyre}
            set={(i) => {
              u((a) => {
                a.tyre = i;
              });
            }}
          />
          <p style={{ color: rubber[a.tyre] }}>
            {
              [
                "Máximo agarre · Vida corta",
                "Equilibrado en seco",
                "Menos agarre · Larga duración",
                "Lluvia ligera",
                "Lluvia intensa",
              ][a.tyre]
            }
          </p>
          <p>
            Autonomía estimada ·{" "}
            {(a.fuel / (tracks[s.track].length * 0.00085)).toFixed(1)} vueltas
          </p>
          <Range
            label="Parada en vuelta (0 manual)"
            v={a.stop}
            max={30}
            set={(i) => {
              u((a) => {
                a.stop = i;
              });
            }}
          />
          <Select
            label="En boxes"
            v={a.next}
            list={tyres}
            set={(i) => {
              u((a) => {
                a.next = i;
              });
            }}
          />
          <label>
            Reparar daños
            <input
              type="checkbox"
              checked={a.repair}
              onChange={() => {
                u((a) => {
                  a.repair = !a.repair;
                });
              }}
            />
          </label>
          <small>
            Entra por la derecha antes de meta. Activa el limitador a 80 km/h.
            Agotar el depósito limita la velocidad.
          </small>
        </section>
      </div>
    </>
  );
}
export function Garage({ s: snapshot, update: commit }: Props) {
  const s = snapshot,
    u = (edit: (t: typeof s.team) => void) => {
      const next = structuredClone(snapshot);
      edit(next.team);
      commit(next);
    };
  const t = s.team;
  return (
    <div className="cols">
      <section>
        <div className="bar">
          <div>
            <Preview color={t.color} accent={t.accent} />
          </div>
          <div>
            <Preview color={t.color} accent={t.second} />
          </div>
        </div>
        <label>
          Nombre
          <input
            maxLength={18}
            placeholder="Tu escudería"
            value={t.name}
            onChange={(e) => {
              u((t) => {
                t.name = e.target.value;
              });
            }}
          />
        </label>
        <label>
          Base · Coche 1 · Coche 2
          <input
            type="color"
            value={t.color}
            onChange={(e) => {
              u((t) => {
                t.color = e.target.value;
              });
            }}
          />
          <input
            type="color"
            value={t.accent}
            onChange={(e) => {
              u((t) => {
                t.accent = e.target.value;
              });
            }}
          />
          <input
            type="color"
            value={t.second}
            onChange={(e) => {
              u((t) => {
                t.second = e.target.value;
              });
            }}
          />
        </label>
        <div className="bar">
          {["◆", "★", "✦", "⚡", "▲"].map((x) => (
            <button
              key={x}
              className={t.logo === x ? "primary" : ""}
              onClick={() => {
                u((t) => {
                  t.logo = x;
                });
              }}
            >
              {x}
            </button>
          ))}
        </div>
        <small>Velocidad · Regularidad · Gestión · Lluvia</small>
        {t.pair.map((d, i) => (
          <div key={i}>
            <Select
              label={i ? "Segundo" : "Titular"}
              list={drivers.map((d) => d.name)}
              v={d}
              set={(j) => {
                if (j !== d && t.cash >= 2 && !t.pair.includes(j)) {
                  u((t) => {
                    t.pair[i] = j;
                    t.cash -= 2;
                  });
                }
              }}
            />
            <p>{drivers[d].s.join("　 /　 ")}</p>
          </div>
        ))}
        <small>Contratación inmediata · 2 M€ por cambio</small>
      </section>
      <section>
        <h2>
          {t.logo} {t.name} · {t.cash} M€
        </h2>
        {[
          "Motor · +11 km/h y aceleración",
          "Aerodinámica · +3,5 % agarre base",
          "Frenos · +1,7 m/s²",
          "Fiabilidad · −13 % daño base",
          "Chasis · +2,5 % agarre y giro",
        ].map((x, i) => (
          <button
            className="row"
            key={x}
            disabled={t.levels[i] >= 5 || t.cash < cost(t.levels[i])}
            onClick={() => {
              u((t) => {
                t.cash -= cost(t.levels[i]++);
              });
            }}
          >
            {x}
            <b>
              {t.levels[i]}/5 ·{" "}
              {t.levels[i] === 5 ? "MAX" : cost(t.levels[i]) + " M€"}
            </b>
          </button>
        ))}
        <p>Por carrera +2 M€ · Top 10 +2 M€ · Podio +3 M€</p>
      </section>
    </div>
  );
}
export function Standings({ s, mode }: Props) {
  const own = mode === 4,
    t = own ? s.team : s.cup;
  const roster = own
    ? [
        ...s.team.pair,
        ...drivers.map((_, i) => i).filter((i) => !s.team.pair.includes(i)),
      ]
    : drivers.map((_, i) => i);
  return (
    <>
      <h2>
        Temporada {t.year} · {t.round}/20
      </h2>
      <div className="cols three">
        {["Pilotos", "Constructores", "Calendario"].map((x, j) => (
          <section key={x}>
            <h3>{x}</h3>
            {(j === 2
              ? tracks.map((tr, i) => ({
                  name: tr.name,
                  value: i < t.round ? "✓" : i === t.round ? "◀" : "",
                }))
              : Array.from({ length: j ? 10 : 20 }, (_, i) => ({
                  name: j
                    ? own && !i
                      ? s.team.logo + " " + s.team.name
                      : teams[i]
                    : drivers[roster[i]].name,
                  value: j
                    ? t.scores[i * 2] + t.scores[i * 2 + 1]
                    : t.pilots[roster[i]],
                })).sort((a, b) => b.value - a.value)
            ).map((item, i) => (
              <label key={i}>
                {i + 1}. {item.name}
                <b>{item.value}</b>
              </label>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
