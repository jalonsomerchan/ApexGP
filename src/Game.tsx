import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Pause, ChevronLeft, ChevronRight } from "lucide-react";
import { launch } from "./render";
import { clock, signed } from "./rules";
import { MapView, Select } from "./ui";
import { tyres, rubber } from "./cars";
import type { Race } from "./engine";
export function Game({
  r,
  end,
  exit,
}: {
  r: Race;
  end: () => void;
  exit: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [, draw] = useState(0),
    pressed = useState(() => new Set<number>())[0];
  const c = r.me,
    t = r.track,
    s = r.cfg,
    keys = pressed;
  const update = () => draw((n) => n + 1);
  function action(i: number) {
    if (i === 4 && !c.pit) r.togglePit();
    if (i === 5) r.toggleLimit();
    if (i === 6) {
      r.pause();
      keys.clear();
    }
    if (i === 7) r.zoom(1);
    if (i === 8) r.zoom(-1);
    update();
  }
  const onAction = useEffectEvent(action);
  const finish = useEffectEvent(end);
  useLayoutEffect(() => {
    const down = (e: KeyboardEvent) => {
      const i = [...s.keys, "Equal", "Minus"].indexOf(e.code);
      if (i < 0 || e.repeat) return;
      e.preventDefault();
      keys.add(i);
      onAction(i);
    };
    const up = (e: KeyboardEvent) => keys.delete(s.keys.indexOf(e.code));
    const blur = () => {
      keys.clear();
      if (!r.paused) r.pause();
      update();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    const held = (i: number) => Number(keys.has(i)),
      prev: boolean[] = [];
    const pad = () => navigator.getGamepads?.()[0];
    const poll = setInterval(() => {
      const g = pad();
      if (g)
        [2, 1, 9, 5, 4].forEach((id, i) => {
          const b = g.buttons[id]?.pressed;
          if (b && !prev[i]) onAction(i + 4);
          prev[i] = b;
        });
    }, 40);
    const stop = launch(
      ref.current!,
      r,
      () => {
        const g = pad(),
          axis = g?.axes[0] || 0;
        return {
          power:
            held(0) - held(1) ||
            (g?.buttons[7]?.value || 0) - (g?.buttons[6]?.value || 0),
          turn: held(3) - held(2) || (Math.abs(axis) > 0.12 ? axis : 0),
          limit: r.limiter,
        };
      },
      () => (r.done ? finish() : update()),
    );
    return () => {
      clearInterval(poll);
      stop();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [keys, r, s]);
  const pos = r.order.indexOf(c),
    speed = Math.round(c.v * 3.6),
    pit = signed(c.d, t.length);
  return (
    <div className="game">
      <div ref={ref} className="surface" />
      <div className="hud left">
        <b>
          P{r.mode === 2 ? r.grid : pos + 1}　 V{" "}
          {Math.min(r.laps, c.times.length + 1)}/
          {isFinite(r.laps) ? r.laps : "∞"}
        </b>
        <div>{clock(r.time - c.start > 0 ? r.time - c.start : 0)}</div>
        <small>
          Mejor {clock(isFinite(c.best) ? c.best : r.record?.time || 0)}
        </small>
        {r.cars.length === 1 ? (
          <small>
            {c.sectors.map((a, i) => (
              <div key={i}>
                S{i + 1}　{clock(a)}
              </div>
            ))}
          </small>
        ) : (
          r.order.slice(Math.max(0, pos - 1), pos + 2).map((o) => (
            <motion.div
              layout
              key={o.id}
              style={{ color: o === c ? "#ff6655" : "white" }}
            >
              {o.name}　
              {o === c
                ? "TÚ"
                : ((c.d - o.d) / Math.max(15, c.v)).toFixed(1) + " s"}
            </motion.div>
          ))
        )}
      </div>
      <div className="hud right">
        <MapView id={s.track} r={r} />
        <small>
          {Math.round(r.temp)} °C　 ☂ {Math.round(r.rain * 100)}%
        </small>
      </div>
      <div className="tools">
        {["Ⅱ", "−", "+", "BOX", "LIM"].map((a, i) => (
          <button
            key={i}
            className={
              (i === 3 && c.request) || (i === 4 && r.limiter) ? "primary" : ""
            }
            onClick={() => action([6, 8, 7, 4, 5][i])}
          >
            {i ? a : <Pause size={15} />}
          </button>
        ))}
      </div>
      <div className="status">
        {r.time < 0 ? (
          <div className="lights">
            {[0, 1, 2, 3, 4].map((i) => (
              <i
                style={{
                  background: r.time + 3.5 > i * 0.6 ? "#ff3029" : "#333",
                }}
                key={i}
              />
            ))}
          </div>
        ) : c.service ? (
          "BOX · " + c.service.toFixed(1) + " s"
        ) : c.pit ? (
          "BOX · 80 km/h"
        ) : r.safe ? (
          "SC · Coche de seguridad"
        ) : r.yellow ? (
          "⚑ Bandera amarilla"
        ) : r.until > r.time ? (
          r.notice
        ) : c.request && pit < 0 && pit > -400 ? (
          "Mantén la derecha · Activa LIM"
        ) : c.slip ? (
          "Rebufo"
        ) : c.invalid ? (
          "Vuelta inválida"
        ) : r.time < 1 ? (
          "¡YA!"
        ) : (
          ""
        )}
      </div>
      <div className="hud speed">
        <b>
          {speed} <small>km/h</small>　{Math.min(8, 1 + Math.floor(c.v / 12))}ª
        </b>
        <div style={{ color: rubber[c.setup.tyre] }}>
          {tyres[c.setup.tyre]} · {Math.round(100 - c.wear * 100)}%
        </div>
        <small>
          {c.fuel.toFixed(1)} L　Daños {Math.round(c.damage * 100)}%
        </small>
      </div>
      {[2, 3, 1, 0].map((i, j) => (
        <button
          key={i}
          style={{
            width: s.size,
            height: s.size,
            [j < 2 ? "left" : "right"]: 14 + (j < 2 ? j : 3 - j) * (s.size + 6),
            display: s.touch ? "grid" : undefined,
          }}
          className={"pedal " + (i === 0 ? "gas" : "")}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            keys.add(s.touch === 2 && i >= 2 ? 5 - i : i);
          }}
          onLostPointerCapture={() =>
            keys.delete(s.touch === 2 && i >= 2 ? 5 - i : i)
          }
        >
          {i === 2 ? (
            <ChevronLeft />
          ) : i === 3 ? (
            <ChevronRight />
          ) : i ? (
            "Freno"
          ) : (
            "Gas"
          )}
        </button>
      ))}
      {r.paused && (
        <div className="overlay">
          <section>
            <h2>Pausa</h2>
            <Select
              label="Próximo juego"
              v={c.setup.next}
              list={tyres}
              set={(i) => {
                r.compound(i);
                update();
              }}
            />
            <label>
              Reparaciones
              <input
                type="checkbox"
                checked={c.setup.repair}
                onChange={() => {
                  r.repairs();
                  update();
                }}
              />
            </label>
            <button onClick={() => action(4)}>
              {c.request ? "Cancelar parada" : "Solicitar parada"}
            </button>
            <p>Flechas para conducir · B boxes · L limitador · ± zoom</p>
            <div className="bar">
              <button className="primary" onClick={() => action(6)}>
                Continuar
              </button>
              {!isFinite(r.laps) && <button onClick={end}>Finalizar</button>}
              <button onClick={exit}>Abandonar</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
export function Results({ r }: { r: Race }) {
  const c = r.me,
    min = Math.min(...c.times),
    span = Math.max(1, Math.max(...c.times) - min);
  return (
    <div className="cols">
      <section>
        <h2>
          {r.mode === 2
            ? "Salida P" + r.grid
            : r.cars.length === 1
              ? r.track.name
              : "Posición " + (r.order.indexOf(c) + 1) + "º"}
        </h2>
        {r.mode === 2
          ? [...r.qual, c.best]
              .sort((a, b) => a - b)
              .map((a, i) => (
                <label key={i}>
                  {i + 1} · {a === c.best ? "Tú" : "Referencia"}
                  <b>{isFinite(a) ? clock(a) : "Sin tiempo"}</b>
                </label>
              ))
          : r.order.map((o, i) => (
              <motion.label
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
                key={i}
                style={{ color: o === c ? "#ff6057" : "" }}
              >
                {i + 1} · {o.name}
                <b>
                  {o.finish
                    ? clock(o.finish)
                    : o === c
                      ? "TÚ"
                      : "−" + Math.round(c.d - o.d) + " m"}
                </b>
              </motion.label>
            ))}
      </section>
      <section>
        <h2>{r.newBest ? "Nuevo récord" : "Tiempos"}</h2>
        <p>
          {c.stints.map((a, i) => (
            <span key={i} style={{ color: rubber[a] }}>
              {i ? " → V" + c.stops[i - 1] + " " : ""}
              {tyres[a]}
            </span>
          ))}
        </p>
        {!c.times.length && "Sin vueltas completas"}
        {c.times.map((a, i) => (
          <label key={i}>
            {i + 1}
            <i
              style={{
                width: 20 + (40 * (a - min)) / span + "%",
                height: 9,
                background: a === min ? "#c088ff" : "#ff3831",
              }}
            />
            {clock(a)}
          </label>
        ))}
      </section>
    </div>
  );
}
