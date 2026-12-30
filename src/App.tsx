import { useEffect, useState } from "react";
import { useMenuInput } from "./menuInput";
import { BindingChoice } from "./menuDialogs";
import { create } from "zustand";
import { motion } from "motion/react";
import { Howl } from "howler";
import {
  FlagTriangleRight,
  Timer,
  Trophy,
  Warehouse,
  Gauge,
  Settings,
  Volume2,
  VolumeX,
  ChevronRight,
  ChevronLeft,
  Wind,
  Sun,
  ArrowLeft,
  Gamepad2,
  CloudRain,
  Check,
  Keyboard,
} from "lucide-react";
import {
  Config,
  Garage,
  Range,
  Select,
  SetupView,
  Standings,
  MapView,
} from "./ui";
import { tracks, mod } from "./tracks";
import { weather } from "./cars";
import { Race } from "./engine";
import { Game, Results } from "./Game";
import { data, initial, type Save } from "./save";
import { score, season } from "./championship";
import { income } from "./economy";
import "./App.css";
const modes = [
  "Carrera rápida",
  "Entrenamiento libre",
  "Clasificación",
  "Campeonato",
  "Mi escudería",
  "Contrarreloj",
];
const icons = [FlagTriangleRight, Gauge, Timer, Trophy, Warehouse, Wind];
const defaults = initial();
const click = new Howl({ src: ["/click.wav"] });
const useUI = create(() => ({ page: "home", mode: 0, sel: 0 }));
const go = (page: string) => useUI.setState({ page });
function pick(sel: number) {
  useUI.setState({ sel: mod(sel, 6) });
}
function open(mode: number) {
  useUI.setState({
    mode,
    sel: mode,
    page: mode === 4 ? "garage" : mode === 3 ? "cup" : "config",
  });
}
export default function App() {
  const [{ s: snapshot, ready }, set] = useState({ s: defaults, ready: false });
  const s = snapshot;
  const [race, setRace] = useState<Race>(),
    [error, fail] = useState(false),
    [settingsReturn, setSettingsReturn] = useState("home");
  const { page, mode, sel } = useUI(),
    home = page === "home",
    own = mode === 4,
    cup = own ? s.team : s.cup;
  function update(next: Save) {
    set({ s: next, ready: true });
    data.put(next, "save").catch(() => fail(true));
  }
  useEffect(() => {
    data
      .get("save")
      .then((v) =>
        set({
          s: {
            ...initial(),
            ...v,
            team: { ...initial().team, ...v?.team },
            cup: { ...season(), ...v?.cup },
          },
          ready: true,
        }),
      )
      .catch(() => {
        fail(true);
        set({ s: defaults, ready: true });
      });
  }, []);
  const sound = () => {
    click.volume(s.volume * 0.002);
    if (s.volume) click.play();
  };
  function back() {
    go(
      (
        {
          settings: settingsReturn,
          setup: "config",
          config: mode === 3 || own ? "cup" : "home",
          cup: own ? "garage" : "home",
          results: mode === 3 || own ? "cup" : "home",
        } as Record<string, string>
      )[page] || "home",
    );
  }
  function cycle(n: number) {
    update({ ...s, track: mod(s.track + n, 20), grid: 0 });
  }
  useMenuInput({
    enabled: ready && page !== "game",
    selector: "main",
    page,
    preferred: home ? "nav .active" : page === "results" || page === "cup" ? ".actions .primary" : ".scroll button,.scroll input",
    back,
    horizontal: (el, dir) => {
      if (home && el.closest("nav")) { cycle(dir); return true; }
      return false;
    },
  });
  const key = "lap-" + s.track + "-" + s.weather + (own ? "-team" : "");
  async function start(qualifying = false) {
    const run = new Race(
      { ...structuredClone(s), grid: s.gridTrack === s.track ? s.grid : 0 },
      mode,
      undefined,
      qualifying,
    );
    setRace(run);
    go("game");
    run.record = await data.get(key).catch(() => undefined);
  }
  function end() {
    const r = race!,
      s = structuredClone(snapshot),
      cup = own ? s.team : s.cup;
    if (r.newBest) data.put(r.record, key).catch(() => fail(true));
    if (mode === 2) {
      s.grid = r.grid;
      s.gridTrack = s.track;
    }
    if (mode === 0) s.grid = 0;
    s.zoom = r.cfg.zoom;
    if ((mode === 3 || own) && r.mode === 2) cup.grid = r.grid;
    else if (mode === 3 || own) {
      score(
        cup,
        r.order.map((c) => c.id),
        r.order.map((c) => c.driver),
      );
      if (own) s.team.cash += income(r.order.indexOf(r.me) + 1);
    }
    update(s);
    go("results");
  }
  if (!ready) return <main />;
  if (page === "game" && race)
    return (
      <Game
        r={race}
        end={end}
        exit={() => {
          update({ ...s, zoom: race.cfg.zoom });
          go("config");
        }}
      />
    );
  const t = tracks[s.track],
    Weather = s.weather ? CloudRain : Sun;
  const titles: Record<string, string> = {
    settings: "Ajustes",
    setup: "Configuración del coche",
    results: "Resultados",
    cup: own ? s.team.logo + " " + s.team.name : "Campeonato",
  };
  return (
    <main className={home ? "home" : ""} onClickCapture={sound}>
      <header>
        <div className="brand">
          <svg viewBox="0 0 85 48">
            <path
              d="M0 46L43 2H62L84 46H63L50 18 23 46Z M33 46L49 29 57 46Z"
              fill="currentColor"
            />
          </svg>
          APEX<span>GP</span>
        </div>
        <div className="bar">
          <button
            aria-label="Sonido"
            onClick={() => {
              update({ ...s, volume: s.volume ? 0 : 35 });
            }}
          >
            {s.volume ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            aria-label="Ajustes"
            onClick={() => {
              if (page === "settings") back();
              else { setSettingsReturn(page); go("settings"); }
            }}
          >
            <Settings />
          </button>
        </div>
      </header>
      {home ? (
        <>
          <nav>
            <h4>Menú principal</h4>
            {modes.map((name, i) => {
              const Icon = icons[i];
              return (
                <motion.button
                  initial={{ x: -16, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: i * 0.035 }}
                  key={name}
                  onFocus={() => pick(i)}
                  onMouseEnter={() => pick(i)}
                  data-nav-id={name}
                  onClick={() => open(i)}
                  className={sel === i ? "active" : ""}
                >
                  <Icon />
                  {name}
                  <ChevronRight />
                </motion.button>
              );
            })}
          </nav>
          <aside>
            <div className="track">
              <MapView id={s.track} />
              <div>
                <small>
                  Circuito {String(s.track + 1).padStart(2, "0")} / 20
                </small>
                <h2>{t.name}</h2>
                <div className="meta">
                  {(t.length / 1000).toFixed(2)} km <Weather size={16} />{" "}
                  {weather[s.weather]}
                </div>
              </div>
            </div>
            <div className="bar">
              <button aria-label="Anterior" onClick={() => cycle(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Siguiente" onClick={() => cycle(1)}>
                <ChevronRight />
              </button>
            </div>
          </aside>
          <footer>
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Navegar
            </span>
            <span>
              <kbd>ENTER</kbd><kbd>A</kbd> Seleccionar
            </span>
            <span>
              <kbd>←</kbd>
              <kbd>→</kbd> Circuito · TAB opciones
            </span>
            <span>
              <Gamepad2 size={20} /> Cruceta / stick · A aceptar
            </span>
          </footer>
        </>
      ) : (
        <motion.div
          key={page}
          className="panel"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="heading">
            <button aria-label="Volver" onClick={back}>
              <ArrowLeft />
            </button>
            <h1>{titles[page] || modes[mode]}</h1>
          </div>
          <div className="scroll" {...(page === "cup" || page === "results" ? { tabIndex: 0, "data-menu-scroll": "", "aria-label": "Desplazar información" } : {})}>
            {page === "config" ? (
              <Config s={s} mode={mode} update={update} />
            ) : page === "garage" ? (
              <Garage s={s} mode={mode} update={update} />
            ) : page === "setup" ? (
              <SetupView s={s} mode={mode} update={update} />
            ) : page === "cup" ? (
              <Standings s={s} mode={mode} update={update} />
            ) : page === "results" && race ? (
              <Results r={race} />
            ) : (
              <div className="cols">
                <section>
                  <Range
                    label="Volumen"
                    v={s.volume}
                    set={(i) => {
                      update({ ...s, volume: i });
                    }}
                  />
                  <Range
                    label="Zoom"
                    min={2}
                    max={10}
                    v={s.zoom}
                    set={(i) => {
                      update({ ...s, zoom: i });
                    }}
                  />
                  <Select
                    label="Gráficos"
                    list={["Bajo", "Medio", "Alto"]}
                    v={s.quality}
                    set={(i) => {
                      update({ ...s, quality: i });
                    }}
                  />
                  <Select
                    label="Táctil"
                    list={["Automático", "Visible", "Giro invertido"]}
                    v={s.touch}
                    set={(i) => {
                      update({ ...s, touch: i });
                    }}
                  />
                  <Range
                    label="Tamaño táctil"
                    min={42}
                    max={96}
                    v={s.size}
                    set={(i) => {
                      update({ ...s, size: i });
                    }}
                  />
                  <label>
                    Trazada
                    <input
                      aria-label="Trazada"
                      type="checkbox"
                      checked={s.line}
                      onChange={() => {
                        update({ ...s, line: !s.line });
                      }}
                    />
                  </label>
                </section>
                <section>
                  <Keyboard />
                  {[
                    "Acelerar",
                    "Frenar",
                    "Izquierda",
                    "Derecha",
                    "Boxes",
                    "Limitador",
                    "Pausa",
                  ].map((x, i) => (
                    <BindingChoice key={i} label={x} value={s.keys[i]} set={code=>{
                      const keys = [...s.keys], other = keys.indexOf(code);
                      if (other >= 0) keys[other] = keys[i];
                      keys[i] = code;
                      update({...s, keys});
                    }}/>
                  ))}
                  <p>
                    Mando · RT / LT · Stick izquierdo / cruceta · X boxes · B limitador ·
                    Start pausa · LB / RB zoom
                  </p>
                </section>
              </div>
            )}
          </div>
          <div className="actions">
            {page === "setup" && (
              <small>
                Dirección asistida · Frena si la trazada se vuelve roja
              </small>
            )}
            {page === "setup" && (own || mode === 3) && (
              <button onClick={() => start(true)}>
                {cup.grid ? "P" + cup.grid + " · Repetir" : "Clasificar"}
              </button>
            )}
            {page === "results" && own && race && race.mode !== 2 && (
              <b>+{income(race.order.indexOf(race.me) + 1)} M€</b>
            )}
            <button
              className="primary"
              disabled={page === "garage" && !s.team.name.trim()}
              onClick={() => {
                if (page === "setup") return void start();
                if (
                  page === "results" &&
                  race?.mode === 2 &&
                  (own || mode === 3)
                )
                  return go("setup");
                const s = structuredClone(snapshot),
                  cup = own ? s.team : s.cup;
                if (page === "cup") {
                  if (cup.round === 20) {
                    Object.assign(cup, season(), { year: cup.year + 1 });
                    update(s);
                    return;
                  }
                  s.track = cup.round;
                  s.grid = 0;
                  if (!own) {
                    if (!cup.round) cup.car = s.car;
                    s.car = cup.car;
                  }
                  update(s);
                  go("config");
                } else if (page === "garage") go("cup");
                else if (page === "config") {
                  if (mode === 3) {
                    cup.car = s.car;
                    update(s);
                  }
                  go("setup");
                } else back();
              }}
            >
              {(
                {
                  config: "Configurar coche",
                  setup: "Salir a pista",
                  garage: "Temporada",
                  cup: cup.round === 20 ? "Nueva temporada" : "Siguiente GP",
                  results: "Continuar",
                } as Record<string, string>
              )[page] || "Guardar"}{" "}
              {page === "settings" ? <Check /> : <ChevronRight />}
            </button>
          </div>
          <div className="panel-hints"><span>↑ ↓ / cruceta: navegar</span><span>← →: ajustar</span><span>ENTER / A: aceptar</span><span>ESC / B: volver</span><span>Stick derecho: desplazar</span></div>
        </motion.div>
      )}
      {error && <div className="status">Guardado local no disponible</div>}
    </main>
  );
}
