import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Delete, Keyboard, X } from "lucide-react";
import { focusMenuItem, menuItems } from "./menuInput";

function MenuDialog({ title, children, close, capture = false }: { title: string; children: ReactNode; close: () => void; capture?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), id = useId();
  useLayoutEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = ref.current!;
    const items = menuItems(root);
    focusMenuItem(items.find(x => x.matches("[data-menu-start]")) || items[0]);
    return () => { if (opener?.isConnected && !opener.matches(":disabled")) focusMenuItem(opener); };
  }, []);
  return createPortal(
    <div className="menu-shade" onClick={e => { if (e.currentTarget === e.target) close(); }}>
      <div className="menu-dialog" role="dialog" aria-modal="true" aria-labelledby={id} data-menu-dialog data-menu-keycapture={capture ? "" : undefined} ref={ref}>
        <div className="heading"><h2 id={id}>{title}</h2><button aria-label="Cancelar" data-menu-back onClick={close}><X size={20}/></button></div>
        <div className="dialog-scroll" data-dialog-scroll>{children}</div>
        <small className="menu-dialog-hints">↑ ↓ ← → / cruceta · ENTER / A aceptar · ESC / B volver</small>
      </div>
    </div>, document.body);
}

export function Choice({ label, value, options, set, disabled = false, disabledOptions = [] }: {
  label: string; value: number; options: string[]; set: (i: number)=>void; disabled?: boolean; disabledOptions?: number[];
}) {
  const [open, show] = useState(false);
  return <>
    <div className="choice-row"><span>{label}</span>
      <button className="choice-trigger" aria-label={label} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => show(true)}>
        <span>{options[value]}</span><ChevronDown size={16}/>
      </button>
    </div>
    {open && <MenuDialog title={label} close={() => show(false)}>
      <div className="choice-list">
        {options.map((name,i) => <button key={i} data-menu-start={i === value ? "" : undefined} aria-current={i === value ? "true":undefined}
          className={i === value ? "chosen-option" : ""} disabled={disabledOptions.includes(i)} onClick={() => { if (i !== value) set(i); show(false); }}>
          {name}{i === value && <span aria-hidden="true">✓</span>}
        </button>)}
      </div>
    </MenuDialog>}
  </>;
}

export function TeamName({ value, set }: {value:string; set:(v:string)=>void}) {
  const [open,show] = useState(false), [draft,change] = useState(value), [upper,shift] = useState(true);
  const id = useId();
  const letters = "QWERTYUIOPASDFGHJKLÑZXCVBNMÁÉÍÓÚÜ0123456789-";
  const start = () => { change(value); show(true); };
  return <>
    <div className="team-name-row">
      <label>Nombre <input aria-label="Nombre de la escudería" data-menu-edit={id} maxLength={18} placeholder="Tu escudería" value={value} onChange={e => set(e.target.value)}/></label>
      <button id={id} aria-label="Teclado en pantalla" onClick={start}><Keyboard size={20}/></button>
    </div>
    {open && <MenuDialog title="Nombre de la escudería" close={() => show(false)}>
      <div className="name-display" aria-live="polite">{draft || "Escribe el nombre"} <small>{draft.length}/18</small></div>
      <div className="letter-grid">
        {Array.from(upper ? letters : letters.toLowerCase()).map((char,i) => <button key={char} data-menu-start={i === 0 ? "" : undefined} disabled={draft.length >= 18} onClick={() => change(old => (old+char).slice(0,18))}>{char}</button>)}
      </div>
      <div className="bar dialog-actions">
        <button onClick={()=>shift(v=>!v)}>{upper ? "abc" : "ABC"}</button>
        <button disabled={draft.length >= 18} onClick={()=>change(v=>(v+" ").slice(0,18))}>Espacio</button>
        <button disabled={!draft.length} aria-label="Borrar último carácter" onClick={()=>change(v=>v.slice(0,-1))}><Delete size={18}/></button>
        <button disabled={!draft.length} onClick={()=>change("")}>Borrar todo</button>
        <button className="primary" onClick={()=>{set(draft);show(false);}}>Aceptar</button>
      </div>
    </MenuDialog>}
  </>;
}

const palette = ["#ff332e","#ff7900","#ffce36","#3bbb72","#0ac9cb","#166cfa","#8a53d9","#ed55a6","#ffffff","#252834","#101820","#aaaaaa"];
function rgb(hex:string) {
  const n = parseInt(hex.slice(1),16) || 0;
  return [n >> 16 & 255,n >> 8 & 255,n & 255];
}
function hex(arr:number[]) { return "#" + arr.map(n=>n.toString(16).padStart(2,"0")).join(""); }
export function ColorChoice({label,value,set}:{label:string;value:string;set:(v:string)=>void}) {
  const [open,show] = useState(false),[draft,change] = useState(value);
  return <>
    <button className="color-trigger" aria-label={label} aria-haspopup="dialog" onClick={()=>{change(value); show(true);}}>
      <span className="color-swatch" style={{background:value}}/>{label}
    </button>
    {open && <MenuDialog title={label} close={()=>show(false)}>
      <div className="color-display" style={{background:draft}}><span>{draft.toUpperCase()}</span></div>
      <div className="palette-grid">
        {palette.map((color,i)=><button key={color} aria-label={color} data-menu-start={i===0 ? "" : undefined}
          aria-pressed={draft.toLowerCase()===color} style={{background:color}} onClick={()=>change(color)} />)}
      </div>
      {["Rojo","Verde","Azul"].map((label,i)=><label key={label} className="color-range">
        {label} <strong>{rgb(draft)[i]}</strong>
        <input aria-label={label} type="range" min={0} max={255} value={rgb(draft)[i]} onChange={e=> {
          const values=rgb(draft); values[i]=+e.target.value;change(hex(values));
        }}/>
      </label>)}
      <div className="bar dialog-actions"><button className="primary" onClick={()=>{set(draft);show(false);}}>Aceptar color</button></div>
    </MenuDialog>}
  </>;
}

const keys = ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Escape","Space","Enter",
  ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ",k=>"Key"+k), ...Array.from("0123456789",k=>"Digit"+k),
  "ShiftLeft","ShiftRight","ControlLeft","ControlRight","Home","End","PageUp","PageDown"];
export function BindingChoice({label,value,set}:{label:string;value:string;set:(v:string)=>void}) {
  const [open,show]=useState(false),[capture,setCapture]=useState(false);
  const close=()=>{setCapture(false);show(false);};
  function assign(key:string) { set(key); close(); }
  useLayoutEffect(()=>{
    if(!capture) return;
    const handler=(e:KeyboardEvent)=>{
      if(e.repeat) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if(e.code==="Escape") setCapture(false);
      else if(keys.includes(e.code)) assign(e.code);
    };
    window.addEventListener("keydown",handler,true);
    return ()=>window.removeEventListener("keydown",handler,true);
  });
  return <>
    <button className="row" aria-label={label} aria-haspopup="dialog" onClick={()=>show(true)}>{label}<b>{value}</b></button>
    {open && <MenuDialog title={label} close={close} capture={capture}>
      <p>Selecciona una tecla con el mando o el teclado. Si ya está asignada, se intercambian ambas funciones.</p>
      <button disabled={capture} onClick={()=>setCapture(true)}>{capture?"Pulsa una tecla (Esc cancela)":"Capturar tecla física"}</button>
      <div className="binding-grid" inert={capture}>
        {(keys.includes(value)?keys:[value,...keys]).map(k=><button key={k} data-menu-start={value===k?"":undefined} aria-current={value===k?"true":undefined} className={value===k?"chosen-option":""} onClick={()=>assign(k)}>{k.replace(/^Key|^Digit/,"")}</button>)}
      </div>
    </MenuDialog>}
  </>;
}
